import { createServer } from 'http'
import { Server } from 'socket.io'

const SOCKET_PORT = 3003 // public via gateway (XTransformPort=3003)
const EMIT_PORT = 3004 // internal only - used by Next.js API routes

// رمز داخلي بسيط لمنع الاستخدام الخارجي لنقطة /emit
const INTERNAL_TOKEN = 'queue-internal-2024'

// ============ Socket.IO server (public) ============
const socketHttp = createServer()

const io = new Server(socketHttp, {
  // DO NOT change the path, it is used by Caddy to forward the request to the correct port
  path: '/',
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
})

io.on('connection', (socket) => {
  console.log(`[connect] ${socket.id}`)

  // الاشتراك في غرف: tenant:{tenantId} أو ticket:{ticketId}
  socket.on('subscribe', (data: { rooms: string[] }) => {
    const rooms = Array.isArray(data?.rooms) ? data.rooms.slice(0, 10) : []
    for (const room of rooms) {
      if (typeof room === 'string' && (room.startsWith('tenant:') || room.startsWith('ticket:'))) {
        socket.join(room)
      }
    }
    socket.emit('subscribed', { rooms })
  })

  socket.on('unsubscribe', (data: { rooms: string[] }) => {
    const rooms = Array.isArray(data?.rooms) ? data.rooms : []
    for (const room of rooms) socket.leave(room)
  })

  // فحص الحيوية
  socket.on('ping-check', () => socket.emit('pong-check', { t: Date.now() }))

  socket.on('error', (error) => {
    console.error(`[error] (${socket.id}):`, error)
  })
})

socketHttp.listen(SOCKET_PORT, () => {
  console.log(`⚡ Queue WebSocket service running on port ${SOCKET_PORT}`)
})

// ============ Internal emit API (localhost only) ============
const emitServer = createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  if (req.method === 'POST' && req.url === '/emit') {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      try {
        const payload = JSON.parse(body)
        if (payload.token !== INTERNAL_TOKEN) {
          res.writeHead(401, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: 'unauthorized' }))
          return
        }
        const { room, event, data } = payload
        if (room && event) {
          if (room === '*') {
            io.emit(event, data)
          } else {
            io.to(room).emit(event, data)
          }
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true, sockets: io.engine.clientsCount }))
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: 'room and event required' }))
        }
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ ok: false, error: 'bad json' }))
      }
    })
    return
  }

  res.writeHead(200, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ ok: true, service: 'queue-socket', clients: io.engine.clientsCount }))
})

emitServer.listen(EMIT_PORT, () => {
  console.log(`🔊 Internal emit API running on port ${EMIT_PORT}`)
})

process.on('SIGTERM', () => {
  console.log('SIGTERM, shutting down...')
  socketHttp.close(() => process.exit(0))
})

process.on('SIGINT', () => {
  console.log('SIGINT, shutting down...')
  socketHttp.close(() => process.exit(0))
})

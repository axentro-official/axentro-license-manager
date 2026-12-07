import 'server-only'
import crypto from 'node:crypto'
import { db, dbReady } from '@/lib/db'

// توقيع رقمي Ed25519 لكل رد من /api/verify.
// المفتاح الخاص لا يغادر السيرفر؛ البرامج تضمّن المفتاح العام فقط وتتحقق به،
// فمحدش يقدر يزيّف سيرفر يرد بـ "active" أو يعيد استخدام رد قديم (بفضل nonce).

type Keys = { privateKey: crypto.KeyObject; publicKeyB64: string }
let cached: Promise<Keys> | null = null

function fromPem(pem: string): Keys {
  const privateKey = crypto.createPrivateKey(pem)
  const pub = crypto.createPublicKey(privateKey).export({ format: 'der', type: 'spki' })
  return { privateKey, publicKeyB64: Buffer.from(pub).toString('base64') }
}

async function loadKeys(): Promise<Keys> {
  const envPem = process.env.LM_SIGNING_KEY
  if (envPem) return fromPem(envPem.replace(/\\n/g, '\n'))

  await dbReady()
  const row = await db.adminSetting.findUnique({ where: { id: 'app' }, select: { signingKey: true } })
  if (row?.signingKey) return fromPem(row.signingKey)

  const { privateKey } = crypto.generateKeyPairSync('ed25519')
  const pem = privateKey.export({ format: 'pem', type: 'pkcs8' }).toString()
  // updateMany بشرط الفراغ يمنع سباق إنشاء مفتاحين من سيرفرين في نفس اللحظة
  await db.adminSetting.updateMany({ where: { id: 'app', signingKey: '' }, data: { signingKey: pem } })
  const saved = await db.adminSetting.findUnique({ where: { id: 'app' }, select: { signingKey: true } })
  return fromPem(saved?.signingKey || pem)
}

export function getSigningKeys(): Promise<Keys> {
  if (!cached) {
    cached = loadKeys().catch((e) => {
      cached = null
      throw e
    })
  }
  return cached
}

export async function getPublicKey(): Promise<string> {
  return (await getSigningKeys()).publicKeyB64
}

/** النص الموقّع بالترتيب الثابت: v1|key|fp|status|expires_at|server_time|nonce */
export function signedPayload(p: {
  key: string
  fp: string
  status: string
  expiresAt: string | null
  serverTime: string
  nonce: string
}): string {
  return ['v1', p.key, p.fp, p.status, p.expiresAt ?? '', p.serverTime, p.nonce].join('|')
}

export async function signResponse(p: Parameters<typeof signedPayload>[0]): Promise<string> {
  const { privateKey } = await getSigningKeys()
  return crypto.sign(null, Buffer.from(signedPayload(p), 'utf8'), privateKey).toString('base64')
}

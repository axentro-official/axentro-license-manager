import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

function pad(n: number, len = 3) {
  return String(n).padStart(len, '0')
}

async function main() {
  console.log('🌱 Seeding demo data...')

  // Clean slate
  await db.licenseCode.deleteMany()
  await db.ticket.deleteMany()
  await db.counter.deleteMany()
  await db.service.deleteMany()
  await db.tenant.deleteMany()

  // ---------- Tenant 1: عيادة النور الطبية ----------
  const nour = await db.tenant.create({
    data: {
      name: 'عيادة النور الطبية',
      code: 'NOOR2024',
      category: 'clinic',
      phone: '01000000001',
      address: 'المهندسين - الجيزة',
      plan: 'pro',
      planExpiresAt: new Date(Date.now() + 27 * 24 * 3600 * 1000),
      alertMinutes: 15,
    },
  })

  const sConsult = await db.service.create({
    data: { tenantId: nour.id, name: 'استشارة عامة', prefix: 'A', avgMinutes: 10 },
  })
  const sFollow = await db.service.create({
    data: { tenantId: nour.id, name: 'متابعة', prefix: 'B', avgMinutes: 5 },
  })
  const sLab = await db.service.create({
    data: { tenantId: nour.id, name: 'تحاليل وأشعة', prefix: 'C', avgMinutes: 15 },
  })

  await db.counter.createMany({
    data: [
      { tenantId: nour.id, serviceId: null, name: 'غرفة كشف 1' },
      { tenantId: nour.id, serviceId: sLab.id, name: 'المختبر' },
    ],
  })

  // ---------- Tenant 2: معامل الشفاء ----------
  const shifa = await db.tenant.create({
    data: {
      name: 'معامل الشفاء',
      code: 'SHIFA2024',
      category: 'lab',
      phone: '01000000002',
      address: 'مدينة نصر - القاهرة',
      plan: 'basic',
      planExpiresAt: new Date(Date.now() + 9 * 24 * 3600 * 1000),
      alertMinutes: 10,
    },
  })

  const sBlood = await db.service.create({
    data: { tenantId: shifa.id, name: 'تحليل صائم', prefix: 'F', avgMinutes: 8 },
  })
  await db.service.create({
    data: { tenantId: shifa.id, name: 'أشعة', prefix: 'X', avgMinutes: 12 },
  })

  await db.counter.create({ data: { tenantId: shifa.id, name: 'شباك سحب عينات 1' } })

  // ---------- Tickets for عيادة النور (today, live queue) ----------
  const now = Date.now()
  const base = new Date()
  base.setHours(0, 0, 0, 0)

  const mkTicket = async (
    service: { id: string },
    number: number,
    prefix: string,
    name: string,
    phone: string,
    status: string,
    times: { calledAt?: Date; startedAt?: Date; finishedAt?: Date } = {}
  ) =>
    db.ticket.create({
      data: {
        tenantId: nour.id,
        serviceId: service.id,
        number,
        code: `${prefix}-${pad(number)}`,
        customerName: name,
        customerPhone: phone,
        status,
        estimatedAt: new Date(now + 5 * 60 * 1000),
        ...times,
      },
    })

  // Done tickets (history for real averages)
  await mkTicket(sConsult, 1, 'A', 'أحمد محمود', '01111111101', 'done', {
    calledAt: new Date(now - 150 * 60000),
    startedAt: new Date(now - 149 * 60000),
    finishedAt: new Date(now - 141 * 60000),
  })
  await mkTicket(sConsult, 2, 'A', 'سارة عبد الله', '01111111102', 'done', {
    calledAt: new Date(now - 130 * 60000),
    startedAt: new Date(now - 129 * 60000),
    finishedAt: new Date(now - 121 * 60000),
  })
  await mkTicket(sFollow, 1, 'B', 'محمد سيد', '01111111103', 'done', {
    calledAt: new Date(now - 100 * 60000),
    startedAt: new Date(now - 100 * 60000),
    finishedAt: new Date(now - 96 * 60000),
  })
  await mkTicket(sLab, 1, 'C', 'منى إبراهيم', '01111111104', 'done', {
    calledAt: new Date(now - 90 * 60000),
    startedAt: new Date(now - 90 * 60000),
    finishedAt: new Date(now - 78 * 60000),
  })

  // Currently serving
  const serving = await mkTicket(sConsult, 3, 'A', 'خالد فؤاد', '01111111105', 'serving', {
    calledAt: new Date(now - 6 * 60000),
    startedAt: new Date(now - 5 * 60000),
  })
  const c1 = await db.counter.findFirst({ where: { tenantId: nour.id, name: 'غرفة كشف 1' } })
  if (c1) {
    await db.counter.update({ where: { id: c1.id }, data: { currentTicketId: serving.id } })
    await db.ticket.update({ where: { id: serving.id }, data: { counterId: c1.id } })
  }

  // Waiting queue
  await mkTicket(sConsult, 4, 'A', 'هدى كامل', '01111111106', 'waiting')
  await mkTicket(sConsult, 5, 'A', 'عمر حسن', '01111111107', 'waiting')
  await mkTicket(sFollow, 2, 'B', 'نور الهدى', '01111111108', 'waiting')
  await mkTicket(sLab, 2, 'C', 'ياسمين سعيد', '01111111109', 'waiting')

  // ---------- Tickets for معامل الشفاء ----------
  await db.ticket.create({
    data: {
      tenantId: shifa.id,
      serviceId: sBlood.id,
      number: 1,
      code: 'F-001',
      customerName: 'زياد طارق',
      customerPhone: '01222222201',
      status: 'waiting',
      estimatedAt: new Date(now + 8 * 60000),
    },
  })

  // ---------- License codes ----------
  const gen = (prefix: string) => {
    const rand = () => Math.random().toString(36).slice(2, 6).toUpperCase()
    return `${prefix}-${rand()}-${rand()}`
  }
  await db.licenseCode.createMany({
    data: [
      { code: 'SMQ-DEMO-BASIC', plan: 'basic', days: 30, note: 'كود تجريبي أساسي' },
      { code: gen('SMQ'), plan: 'basic', days: 30 },
      { code: gen('SMQ'), plan: 'pro', days: 30 },
      { code: gen('SMQ'), plan: 'enterprise', days: 90 },
    ],
  })

  console.log('✅ Seed done:')
  console.log(`   عيادة النور: code=NOOR2024 (${nour.id})`)
  console.log(`   معامل الشفاء: code=SHIFA2024 (${shifa.id})`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())

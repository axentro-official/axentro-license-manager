import 'server-only'
import { db } from '@/lib/db'

// ============================================================
// AXENTRO — تهيئة قاعدة البيانات تلقائيًا (Bootstrap)
// ينشئ كل الجداول والفهارس والمفاتيح الأجنبية أول مرة يعمل
// التطبيق على قاعدة Postgres فارغة (Neon مثلاً) — بدون أي خطوة
// يدوية: امنح التطبيق رابط القاعدة وسيتكفّى بالباقي وحده.
// كل العبارات idempotent (IF NOT EXISTS) فيمكن استدعاؤها بأمان
// في كل مرة، ويُنفَّذ الفحص مرة واحدة لكل عملية تشغيل.
// ============================================================

const TABLES: string[] = [
  `CREATE TABLE IF NOT EXISTS "Tenant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'clinic',
    "phone" TEXT,
    "address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "plan" TEXT NOT NULL DEFAULT 'trial',
    "planExpiresAt" TIMESTAMP(3),
    "alertMinutes" INTEGER NOT NULL DEFAULT 15,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "Service" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL DEFAULT 'A',
    "avgMinutes" INTEGER NOT NULL DEFAULT 10,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "Counter" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "serviceId" TEXT,
    "name" TEXT NOT NULL,
    "currentTicketId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Counter_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "Ticket" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "counterId" TEXT,
    "number" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'waiting',
    "source" TEXT NOT NULL DEFAULT 'qr',
    "notified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "calledAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "estimatedAt" TIMESTAMP(3),
    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "LicenseCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'basic',
    "days" INTEGER NOT NULL DEFAULT 30,
    "note" TEXT,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "usedById" TEXT,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LicenseCode_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "Project" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "License" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "clientEmail" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationUnit" TEXT NOT NULL DEFAULT 'day',
    "durationValue" INTEGER NOT NULL DEFAULT 30,
    "endDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'Active',
    "notes" TEXT,
    "deviceFp" TEXT,
    "deviceBoundAt" TIMESTAMP(3),
    "lastDevice" TEXT,
    "lastVerifyAt" TIMESTAMP(3),
    "activations" INTEGER NOT NULL DEFAULT 0,
    "deviceIp" TEXT,
    "deviceCountry" TEXT,
    "deviceCity" TEXT,
    "deviceOs" TEXT,
    "deviceBrowser" TEXT,
    "deviceType" TEXT,
    "deviceScreen" TEXT,
    "deviceTz" TEXT,
    "deviceLang" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "License_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "LicenseLog" (
    "id" TEXT NOT NULL,
    "licenseId" TEXT,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LicenseLog_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "VerifyEvent" (
    "id" TEXT NOT NULL,
    "licenseId" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "ip" TEXT,
    "country" TEXT,
    "city" TEXT,
    "os" TEXT,
    "browser" TEXT,
    "deviceType" TEXT,
    "screen" TEXT,
    "tz" TEXT,
    "lang" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VerifyEvent_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "AdminSetting" (
    "id" TEXT NOT NULL DEFAULT 'app',
    "passwordHash" TEXT NOT NULL,
    "alertPercent" INTEGER NOT NULL DEFAULT 20,
    "adminEmail" TEXT NOT NULL DEFAULT 'axentroofficial@gmail.com',
    "brandLink" TEXT NOT NULL DEFAULT 'https://axentro.site/links.html',
    "smtpHost" TEXT NOT NULL DEFAULT 'smtp.gmail.com',
    "smtpPort" INTEGER NOT NULL DEFAULT 465,
    "smtpUser" TEXT NOT NULL DEFAULT '',
    "smtpPass" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdminSetting_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "EmailLog" (
    "id" TEXT NOT NULL,
    "licenseId" TEXT,
    "kind" TEXT NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
  )`,
]

// أعمدة جديدة تُضاف للجداول القائمة بأمان (idempotent) — لقواعد بيانات أُنشئت بنسخة أقدم
const COLUMN_UPGRADES: string[] = [
  `ALTER TABLE "License" ADD COLUMN IF NOT EXISTS "alertSentAt" TIMESTAMP(3)`,
  `ALTER TABLE "AdminSetting" ADD COLUMN IF NOT EXISTS "smtpHost" TEXT NOT NULL DEFAULT 'smtp.gmail.com'`,
  `ALTER TABLE "AdminSetting" ADD COLUMN IF NOT EXISTS "smtpPort" INTEGER NOT NULL DEFAULT 465`,
  `ALTER TABLE "AdminSetting" ADD COLUMN IF NOT EXISTS "smtpUser" TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE "AdminSetting" ADD COLUMN IF NOT EXISTS "smtpPass" TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE "AdminSetting" ADD COLUMN IF NOT EXISTS "signingKey" TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE "AdminSetting" ADD COLUMN IF NOT EXISTS "loginFails" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "AdminSetting" ADD COLUMN IF NOT EXISTS "loginLockedUntil" TIMESTAMP(3)`,
]

const INDEXES: string[] = [
  `CREATE UNIQUE INDEX IF NOT EXISTS "Tenant_code_key" ON "Tenant"("code")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Ticket_code_key" ON "Ticket"("code")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "LicenseCode_code_key" ON "LicenseCode"("code")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Project_name_key" ON "Project"("name")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "License_key_key" ON "License"("key")`,
  `CREATE INDEX IF NOT EXISTS "License_projectId_idx" ON "License"("projectId")`,
  `CREATE INDEX IF NOT EXISTS "License_status_idx" ON "License"("status")`,
  `CREATE INDEX IF NOT EXISTS "LicenseLog_licenseId_idx" ON "LicenseLog"("licenseId")`,
  `CREATE INDEX IF NOT EXISTS "LicenseLog_createdAt_idx" ON "LicenseLog"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "VerifyEvent_licenseId_createdAt_idx" ON "VerifyEvent"("licenseId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "EmailLog_createdAt_idx" ON "EmailLog"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "EmailLog_licenseId_idx" ON "EmailLog"("licenseId")`,
]

// المفاتيح الأجنبية — بحماية EXISTS علشان تبقى idempotent بالكامل
const FOREIGN_KEYS: Array<{ name: string; ddl: string }> = [
  { name: 'Service_tenantId_fkey', ddl: `ALTER TABLE "Service" ADD CONSTRAINT "Service_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE` },
  { name: 'Counter_tenantId_fkey', ddl: `ALTER TABLE "Counter" ADD CONSTRAINT "Counter_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE` },
  { name: 'Counter_serviceId_fkey', ddl: `ALTER TABLE "Counter" ADD CONSTRAINT "Counter_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE SET NULL ON UPDATE CASCADE` },
  { name: 'Ticket_tenantId_fkey', ddl: `ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE` },
  { name: 'Ticket_serviceId_fkey', ddl: `ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE` },
  { name: 'Ticket_counterId_fkey', ddl: `ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_counterId_fkey" FOREIGN KEY ("counterId") REFERENCES "Counter"("id") ON DELETE SET NULL ON UPDATE CASCADE` },
  { name: 'LicenseCode_usedById_fkey', ddl: `ALTER TABLE "LicenseCode" ADD CONSTRAINT "LicenseCode_usedById_fkey" FOREIGN KEY ("usedById") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE` },
  { name: 'License_projectId_fkey', ddl: `ALTER TABLE "License" ADD CONSTRAINT "License_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE` },
  { name: 'LicenseLog_licenseId_fkey', ddl: `ALTER TABLE "LicenseLog" ADD CONSTRAINT "LicenseLog_licenseId_fkey" FOREIGN KEY ("licenseId") REFERENCES "License"("id") ON DELETE CASCADE ON UPDATE CASCADE` },
  { name: 'VerifyEvent_licenseId_fkey', ddl: `ALTER TABLE "VerifyEvent" ADD CONSTRAINT "VerifyEvent_licenseId_fkey" FOREIGN KEY ("licenseId") REFERENCES "License"("id") ON DELETE CASCADE ON UPDATE CASCADE` },
  { name: 'EmailLog_licenseId_fkey', ddl: `ALTER TABLE "EmailLog" ADD CONSTRAINT "EmailLog_licenseId_fkey" FOREIGN KEY ("licenseId") REFERENCES "License"("id") ON DELETE SET NULL ON UPDATE CASCADE` },
]

// فحص سريع: هل الجداول الأساسية موجودة أصلًا؟
// استعلام واحد رخيص بدل ~30 أمر إنشاء في كل بارد تشغيل —
// هذا يقلّص زمن أول طلب على Neon (سكون/إيقاظ) كثيرًا ويمنع
// أخطاء المهلة (500) التي ظهرت أول تشغيل على الإنتاج.
const PROBE_SQL = `SELECT (
  to_regclass('public."License"') IS NOT NULL
  AND to_regclass('public."LicenseLog"') IS NOT NULL
  AND to_regclass('public."VerifyEvent"') IS NOT NULL
  AND to_regclass('public."AdminSetting"') IS NOT NULL
  AND to_regclass('public."Project"') IS NOT NULL
  AND to_regclass('public."EmailLog"') IS NOT NULL
  AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'License' AND column_name = 'alertSentAt')
  AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'AdminSetting' AND column_name = 'smtpUser')
  AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'AdminSetting' AND column_name = 'signingKey')
  AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'AdminSetting' AND column_name = 'loginLockedUntil')
) AS ok`

async function attemptBootstrap(): Promise<void> {
  const probe = await db.$queryRawUnsafe<Array<{ ok: boolean }>>(PROBE_SQL)
  if (probe[0]?.ok) return // كل شيء جاهز — تخطّى الإنشاء بالكامل

  for (const stmt of TABLES) {
    await db.$executeRawUnsafe(stmt)
  }
  for (const stmt of COLUMN_UPGRADES) {
    await db.$executeRawUnsafe(stmt)
  }
  for (const stmt of INDEXES) {
    await db.$executeRawUnsafe(stmt)
  }
  for (const fk of FOREIGN_KEYS) {
    const exists = await db.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT COUNT(*)::int AS n FROM pg_constraint WHERE conname = $1`,
      fk.name
    )
    if (!exists[0]?.n) {
      try {
        await db.$executeRawUnsafe(fk.ddl)
      } catch (e) {
        // سباق تهيئة متزامن (خادمان أنشأا القيد معًا) — آمن التجاهل
        if (!String(e).includes('already exists')) throw e
      }
    }
  }
}

/** إعادة محاولة واحدة بعد مهلة قصيرة — ترعى حالة استيقاظ Neon البطيء */
async function withRetry(): Promise<void> {
  try {
    await attemptBootstrap()
  } catch {
    await new Promise((r) => setTimeout(r, 1500))
    await attemptBootstrap() // لو فشلت الثانية نُرمي الخطأ الحقيقي
  }
}

let ready: Promise<void> | null = null

/** يضمن وجود كل جداول التطبيق — يُنفَّذ مرة واحدة لكل عملية */
export function ensureSchema(): Promise<void> {
  // تشغيل محلي على SQLite (تطوير/تجربة): المخطط يُدار عبر prisma db push
  // وأوامر Postgres الخاصة (pg_constraint / to_regclass) لا تعمل هنا — نتخطّاها بأمان
  if (process.env.DATABASE_URL?.startsWith('file:')) {
    return Promise.resolve()
  }
  if (!ready) {
    ready = withRetry().catch((e) => {
      ready = null // اسمح بمحاولة جديدة في الطلب التالي عند الفشل
      console.error('[bootstrap-schema] failed:', e)
      throw e
    })
  }
  return ready
}

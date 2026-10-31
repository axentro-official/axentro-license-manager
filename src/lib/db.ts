import { PrismaClient } from '@prisma/client'
import { ensureSchema } from '@/lib/bootstrap-schema'

// ============================================================
// AXENTRO — عميل قاعدة البيانات
// • الإنتاج (Vercel): Postgres سحابي عبر Neon — الرابط في
//   DATABASE_URL. عند رابط Neon يتم ضبط إعدادات التجمع تلقائيًا
//   (pgbouncer + connection_limit) ليناسب بيئة Serverless.
// • أول تشغيل على قاعدة فارغة: تُنشأ كل الجداول تلقائيًا
//   (bootstrap-schema) — بدون أي خطوة يدوية.
// ============================================================

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  axentroSchemaReady?: Promise<void>
}

/** يضبط معاملات رابط Neon (تجمع اتصالات + SSL) تلقائيًا */
function normalizeDatabaseUrl(raw: string): string {
  try {
    const u = new URL(raw)
    if (!u.hostname.endsWith('.neon.tech')) return raw
    if (!u.searchParams.has('sslmode')) u.searchParams.set('sslmode', 'require')
    if (!u.searchParams.has('pgbouncer')) u.searchParams.set('pgbouncer', 'true')
    if (!u.searchParams.has('connection_limit')) u.searchParams.set('connection_limit', '1')
    return u.toString()
  } catch {
    return raw
  }
}

process.env.DATABASE_URL = normalizeDatabaseUrl(process.env.DATABASE_URL ?? '')

function createPrisma(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? ['error'] : ['error', 'warn'],
  })
}

export const db = globalForPrisma.prisma ?? createPrisma()

/** يضمن تهيئة الجداول مرة واحدة لكل عملية (Vercel/Lambda) */
export function dbReady(): Promise<void> {
  if (!globalForPrisma.axentroSchemaReady) {
    globalForPrisma.axentroSchemaReady = ensureSchema()
  }
  return globalForPrisma.axentroSchemaReady
}

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

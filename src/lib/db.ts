import { PrismaClient } from '@prisma/client'
import { PrismaLibSQL } from '@prisma/adapter-libsql'
import { createClient } from '@libsql/client'

// ============================================================
// AXENTRO — عميل قاعدة البيانات
// • التطوير المحلي: SQLite ملف محلي (db/custom.db)
// • الإنتاج (Vercel): Turso/libSQL تلقائيًا عند وجود
//   TURSO_DATABASE_URL + TURSO_AUTH_TOKEN — علشان التراخيص
//   والبيانات تبقى ثابتة ولا تضيع مع كل عملية نشر
// ============================================================

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrisma(): PrismaClient {
  const tursoUrl = process.env.TURSO_DATABASE_URL

  if (tursoUrl) {
    // إنتاج: قاعدة Turso السحابية (نفس SQLite لكن على السحابة)
    const libsql = createClient({
      url: tursoUrl,
      authToken: process.env.TURSO_AUTH_TOKEN,
    })
    return new PrismaClient({ adapter: new PrismaLibSQL(libsql) })
  }

  // تطوير محلي: ملف SQLite
  return new PrismaClient({ log: ['query'] })
}

export const db = globalForPrisma.prisma ?? createPrisma()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db

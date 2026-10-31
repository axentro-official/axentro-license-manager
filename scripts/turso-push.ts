// ============================================================
// AXENTRO — رفع جداول قاعدة البيانات إلى Turso
// الاستخدام (بعد إعداد TURSO_DATABASE_URL و TURSO_AUTH_TOKEN في .env):
//   bun run db:push:turso
// يولّد SQL من prisma/schema.prisma وينفّذه على قاعدة Turso مباشرة
// ============================================================

import { createClient } from '@libsql/client'
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const url = process.env.TURSO_DATABASE_URL
const token = process.env.TURSO_AUTH_TOKEN

if (!url) {
  console.error('❌ اكتب TURSO_DATABASE_URL في ملف .env أولاً (رابط قاعدة Turso)')
  console.error('   مثال: TURSO_DATABASE_URL=libsql://axentro-licenses-username.turso.io')
  process.exit(1)
}

console.log('⏳ توليد SQL من prisma/schema.prisma …')
const sql = execSync(
  'bunx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script',
  { encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] }
)

const tmp = path.join(process.cwd(), 'prisma', 'schema.generated.sql')
fs.writeFileSync(tmp, sql)

console.log(`⏳ رفع الجداول إلى ${url} …`)
const db = createClient({ url, authToken: token })
await db.executeMultiple(sql)

console.log('✅ تم إنشاء كل الجداول في Turso — قاعدة البيانات جاهزة!')
console.log('   الخطوة التالية: شغّل التطبيق وادخل بحساب المدير (أول دخول يجهّز الإعدادات تلقائيًا).')
process.exit(0)

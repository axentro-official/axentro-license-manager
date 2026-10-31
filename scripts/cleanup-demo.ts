// ============================================================
// تنظيف البيانات التجريبية — التراخيص الحقيقية فقط هي التي تبقى
// (تُستورد من الشيت القديم عبر زر «استيراد قديم»)
// ============================================================
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

async function main() {
  const logs = await db.licenseLog.deleteMany({})
  const licenses = await db.license.deleteMany({})
  const filler = await db.project.deleteMany({ where: { name: 'مشاريع مستقبلية' } })
  console.log(`Deleted: ${licenses.count} demo licenses, ${logs.count} logs, ${filler.count} filler project(s)`)
  const projects = await db.project.findMany({ select: { name: true } })
  console.log('Remaining projects:', projects.map((p) => p.name))
}

main().finally(() => db.$disconnect())

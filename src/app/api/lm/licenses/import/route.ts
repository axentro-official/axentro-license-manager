import { NextRequest, NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'
import {
  generateLicenseKey,
  normalizeKey,
  computeEndDate,
  durationLabel,
  LM_UNITS,
  addLog,
} from '@/lib/lm'

// ============================================================
// POST /api/lm/licenses/import — ترحيل التراخيص القديمة من Google Sheets
// يستقبل نصًا ملصوقًا (TSV من نسخ الجدول مباشرة أو CSV)
// الأعمدة المتوقعة (بنفس ترتيب الشيت القديم):
// license_key | client_name | client_email | start_date | duration_value
// | duration_unit | end_date | status | notes | alert_sent | device_fp | last_device
// ============================================================

function parseDateRobust(s: string): Date | null {
  const v = s.trim()
  if (!v) return null
  // ISO أو قابل للتحويل مباشرة
  const direct = new Date(v)
  if (!Number.isNaN(direct.getTime())) return direct
  // dd-MM-yyyy hh:mm:ss a / dd-MM-yyyy hh:mm a
  const m = v.match(
    /^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  )
  if (m) {
    const day = Number(m[1])
    const month = Number(m[2]) - 1
    const year = Number(m[3])
    let hour = Number(m[4] ?? 0)
    const minute = Number(m[5] ?? 0)
    const second = Number(m[6] ?? 0)
    const ampm = m[7]?.toUpperCase()
    if (ampm === 'PM' && hour < 12) hour += 12
    if (ampm === 'AM' && hour === 12) hour = 0
    const d = new Date(Date.UTC(2000, 0, 1))
    d.setUTCFullYear(year, month, day)
    d.setUTCHours(hour, minute, second, 0)
    return d
  }
  return null
}

function normalizeUnit(u: string): string {
  const v = u.trim().toLowerCase()
  if (['minute', 'minutes', 'دقيقة', 'دقائق'].includes(v)) return 'minutes'
  if (['hour', 'hours', 'ساعة', 'ساعات'].includes(v)) return 'hour'
  if (['day', 'days', 'يوم', 'أيام'].includes(v)) return 'day'
  if (['month', 'months', 'شهر', 'شهور'].includes(v)) return 'month'
  if (['year', 'years', 'سنة', 'سنوات'].includes(v)) return 'year'
  if (['lifetime', 'مدى الحياة', 'مدىالحياة', '∞'].includes(v)) return 'lifetime'
  return ''
}

function normalizeStatus(s: string): string {
  const v = s.trim().toLowerCase()
  if (['suspended', 'موقوف', 'موقوفة'].includes(v)) return 'Suspended'
  if (['expired', 'منتهي', 'منتهية'].includes(v)) return 'Expired'
  return 'Active'
}

export async function POST(req: NextRequest) {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const body = await req.json().catch(() => ({}))
    const projectId = String(body?.projectId ?? '')
    const text = String(body?.text ?? '')
    if (!projectId) return NextResponse.json({ error: 'اختر المشروع الذي ستستورد له' }, { status: 400 })
    if (!text.trim()) return NextResponse.json({ error: 'الصق بيانات التراخيص أولًا' }, { status: 400 })

    const project = await db.project.findUnique({ where: { id: projectId } })
    if (!project) return NextResponse.json({ error: 'المشروع غير موجود' }, { status: 404 })

    const lines = text.split(/\r?\n/).filter((l) => l.trim())
    const imported: string[] = []
    const skipped: Array<{ row: string; reason: string }> = []
    let count = 0

    for (const line of lines) {
      const cols = (line.includes('\t') ? line.split('\t') : line.split(',')).map((c) =>
        c.replace(/^"|"$/g, '').trim()
      )
      // تجاهل صف العناوين
      if (cols[0]?.toLowerCase().includes('license_key') || cols[0] === 'المفتاح') continue

      const rawKey = cols[0] ?? ''
      const clientName = cols[1] ?? ''
      const clientEmail = cols[2] || null
      const startDate = parseDateRobust(cols[3] ?? '') ?? new Date()
      const value = Math.max(1, Math.floor(Number(cols[4]) || 1))
      const unitRaw = cols[5] ?? ''
      const endDateRaw = parseDateRobust(cols[6] ?? '')
      const status = normalizeStatus(cols[7] ?? '')
      const notes = cols[8] || 'مستورد من Google Sheets'
      const deviceFp = cols[10] || null

      const unit = normalizeUnit(unitRaw)
      if (!rawKey && !clientName) {
        skipped.push({ row: line.slice(0, 60), reason: 'صف فارغ/غير مفهوم' })
        continue
      }
      if (!unit || !LM_UNITS.includes(unit as (typeof LM_UNITS)[number])) {
        skipped.push({ row: line.slice(0, 60), reason: `مدة غير معروفة: "${unitRaw}"` })
        continue
      }

      const key = rawKey ? normalizeKey(rawKey) : generateLicenseKey()
      const exists = await db.license.findUnique({ where: { key } })
      if (exists) {
        skipped.push({ row: key, reason: 'المفتاح موجود مسبقًا' })
        continue
      }

      const endDate =
        endDateRaw ??
        computeEndDate(unit, unit === 'lifetime' ? 1 : value, startDate) ??
        computeEndDate('day', 30, startDate)

      const finalStatus =
        status === 'Active' && endDate && endDate < new Date() && unit !== 'lifetime'
          ? 'Expired'
          : status

      const created = await db.license.create({
        data: {
          key,
          projectId,
          clientName: clientName || 'عميل بدون اسم',
          clientEmail,
          startDate,
          durationUnit: unit,
          durationValue: unit === 'lifetime' ? 1 : value,
          endDate: unit === 'lifetime' ? null : endDate,
          status: finalStatus,
          notes,
          deviceFp,
          activations: deviceFp ? 1 : 0,
        },
      })
      await addLog(
        created.id,
        'imported',
        `استيراد من Google Sheets — ${durationLabel(unit, unit === 'lifetime' ? 1 : value)}`
      )
      imported.push(key)
      count++
    }

    return NextResponse.json({ imported: count, keys: imported, skipped })
  } catch (e) {
    console.error('[lm/licenses/import] failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

import { NextResponse } from 'next/server'
import { db, dbReady } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'
import { durationLabel } from '@/lib/lm'

// ============================================================
// GET /api/lm/licenses/export — نسخة احتياطية CSV لكل التراخيص
// ============================================================

function csvCell(v: string | number | null | undefined): string {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export async function GET() {
  await dbReady()
  if (!(await isLmAuthed())) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  try {
    const rows = await db.license.findMany({
      include: { project: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    })
    const header = [
      'license_key',
      'client_name',
      'client_email',
      'project',
      'start_date',
      'duration_value',
      'duration_unit',
      'end_date',
      'status',
      'notes',
      'device_fp',
      'activations',
      'last_verify_at',
    ]
    const lines = [header.join(',')]
    for (const l of rows) {
      lines.push(
        [
          l.key,
          l.clientName,
          l.clientEmail ?? '',
          l.project.name,
          l.startDate.toISOString(),
          l.durationValue,
          l.durationUnit,
          l.endDate?.toISOString() ?? '',
          l.status,
          durationLabel(l.durationUnit, l.durationValue),
          l.deviceFp ?? '',
          l.activations,
          l.lastVerifyAt?.toISOString() ?? '',
        ]
          .map(csvCell)
          .join(',')
      )
    }
    // BOM لدعم العربية في Excel
    const csv = '\uFEFF' + lines.join('\n')
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="axentro-licenses-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    })
  } catch (e) {
    console.error('[lm/licenses/export] failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

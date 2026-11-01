import { NextResponse, after } from 'next/server'
import { db } from '@/lib/db'
import { isLmAuthed } from '@/lib/lm-session'
import { getLmSetting, runMaintenance, ensureProjectsSeeded, timeLeftParts, logActionLabel } from '@/lib/lm'
import { maybeCheckAlerts } from '@/lib/lm-email'

// ============================================================
// GET /api/lm/overview — إحصائيات لوحة التراخيص
// ============================================================

export async function GET() {
  if (!(await isLmAuthed())) {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
  }

  try {
    await ensureProjectsSeeded()
    await runMaintenance()
    const setting = await getLmSetting()

    // فحص التنبيهات تلقائيًا بعد الرد (بخانة اختناق كل 5 دقائق) —
    // زي زر «فحص وإرسال التنبيهات» في الشيت القديم بس بدون ما تدوس عليه
    after(async () => {
      await maybeCheckAlerts()
    })

    const [total, active, suspended, expired, lifetime] = await Promise.all([
      db.license.count(),
      db.license.count({ where: { status: 'Active' } }),
      db.license.count({ where: { status: 'Suspended' } }),
      db.license.count({ where: { status: 'Expired' } }),
      db.license.count({ where: { status: 'Active', durationUnit: 'lifetime' } }),
    ])

    // تراخيص نشطة (لحساب "تنتهي قريبًا" حسب نسبة التنبيه من المدة)
    const activeLicenses = await db.license.findMany({
      where: { status: 'Active' },
      include: { project: { select: { name: true } } },
      orderBy: { endDate: 'asc' },
    })

    const now = new Date()
    const expiringSoon = activeLicenses.filter((l) => {
      if (l.durationUnit === 'lifetime' || !l.endDate) return false
      const totalMs = l.startDate.getTime() - (l.endDate?.getTime() ?? 0)
      const durationMs = Math.abs(totalMs)
      const left = l.endDate.getTime() - now.getTime()
      return left <= (durationMs * setting.alertPercent) / 100 && left > 0
    })

    const verifications24h = await db.licenseLog.count({
      where: { action: 'verified', createdAt: { gte: new Date(now.getTime() - 86400000) } },
    })

    // توزيع التراخيص على المشاريع
    const projects = await db.project.findMany({
      include: { _count: { select: { licenses: true } } },
      orderBy: { createdAt: 'asc' },
    })
    const byProjectRaw = await db.license.groupBy({
      by: ['projectId', 'status'],
      _count: { _all: true },
    })
    const byProject = projects.map((p) => {
      const rows = byProjectRaw.filter((r) => r.projectId === p.id)
      const get = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0
      return {
        id: p.id,
        name: p.name,
        total: p._count.licenses,
        active: get('Active'),
        expired: get('Expired'),
        suspended: get('Suspended'),
      }
    })

    const recentLogs = await db.licenseLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 12,
      include: { license: { select: { key: true, clientName: true } } },
    })

    return NextResponse.json({
      counts: { total, active, suspended, expired, lifetime, expiringSoon: expiringSoon.length, verifications24h },
      alertPercent: setting.alertPercent,
      expiring: expiringSoon.slice(0, 8).map((l) => {
        const left = timeLeftParts(l.endDate, now)
        return {
          id: l.id,
          key: l.key,
          clientName: l.clientName,
          projectName: l.project.name,
          endDate: l.endDate?.toISOString() ?? null,
          daysLeft: left.days,
          hoursLeft: left.hours,
          minutesLeft: left.minutes,
          alertSentAt: l.alertSentAt?.toISOString() ?? null,
        }
      }),
      byProject,
      recentLogs: recentLogs.map((lg) => ({
        id: lg.id,
        action: lg.action,
        actionLabel: logActionLabel(lg.action),
        detail: lg.detail,
        createdAt: lg.createdAt.toISOString(),
        licenseKey: lg.license?.key ?? null,
        clientName: lg.license?.clientName ?? null,
      })),
    })
  } catch (e) {
    console.error('[lm/overview] failed:', e)
    return NextResponse.json({ error: 'حدث خطأ غير متوقع' }, { status: 500 })
  }
}

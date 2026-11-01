'use client'

import { useEffect, useState } from 'react'
import { parseRoute, type AppRoute } from '@/lib/navigation'
import LandingView from '@/components/queue/landing-view'
import JoinView from '@/components/queue/join-view'
import TicketView from '@/components/queue/ticket-view'
import ClinicView from '@/components/queue/clinic-view'
import DisplayView from '@/components/queue/display-view'
import AdminView from '@/components/queue/admin-view'
import LicenseManagerView from '@/components/licenses/license-manager-view'
import Wordmark from '@/components/axentro/wordmark'
import { Loader2 } from 'lucide-react'

/**
 * غلاف التطبيق — كل الشاشات تعيش على المسار الجذر /
 * التنقل عبر معامل v في الرابط (يعمل مع QR وروابط المشاركة)
 */
export default function Home() {
  const [route, setRoute] = useState<AppRoute | null>(null)

  useEffect(() => {
    const sync = () => setRoute(parseRoute(window.location.search))
    sync()
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  // شاشة تحميل قصيرة بهوية Axentro حتى تحديد المسار (تمنع مشاكل الـ hydration)
  if (!route) {
    return (
      <div className="ax-glow flex min-h-screen flex-col items-center justify-center bg-ax-black text-neutral-100">
        <div className="mb-6 text-center">
          <Wordmark textSize="text-3xl" iconSize="h-8 w-8" />
          <p className="mt-2 text-sm text-neutral-400">لوحة إدارة التراخيص</p>
        </div>
        <Loader2 className="h-6 w-6 animate-spin text-ax-accent/70" />
      </div>
    )
  }

  switch (route.v) {
    case 'join':
      return <JoinView tenantId={route.tenantId} serviceId={route.serviceId} />
    case 'ticket':
      return <TicketView code={route.code} />
    case 'clinic':
      return <ClinicView tenantId={route.tenantId} />
    case 'display':
      return <DisplayView tenantId={route.tenantId} />
    case 'admin':
      return <AdminView />
    case 'home':
      return <LandingView />
    default:
      // لوحة إدارة تراخيص Axentro — الشاشة الافتراضية مؤقتًا (?v=licenses أيضًا)
      return <LicenseManagerView />
  }
}

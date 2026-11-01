import { NextRequest, NextResponse } from 'next/server'
import QRCode from 'qrcode'

// ============================================================
// GET /api/qr?d=<نص>&s=<حجم> — صورة QR PNG عامة
// بتُحط في إيميلات النظام (زي QR_IMG في الشيت القديم)
// افتراضيًا تولّد QR لرابط البراند — تعمل في Gmail وكل العملاء
// ============================================================

export async function GET(req: NextRequest) {
  try {
    const data = req.nextUrl.searchParams.get('d') || 'https://axentro.site/links.html'
    const size = Math.min(400, Math.max(60, Number(req.nextUrl.searchParams.get('s')) || 140))
    const png = await QRCode.toBuffer(data.slice(0, 500), {
      width: size,
      margin: 1,
      color: { dark: '#0a0a0a', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
    return new NextResponse(new Uint8Array(png), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400',
      },
    })
  } catch (e) {
    console.error('[api/qr] failed:', e)
    return NextResponse.json({ error: 'تعذر توليد QR' }, { status: 400 })
  }
}

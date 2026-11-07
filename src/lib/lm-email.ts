import 'server-only'
import crypto from 'node:crypto'
import { AXENTRO_EMAIL_SIGNATURE_ASSETS } from '@/lib/lm-email-assets'
import nodemailer, { type Transporter } from 'nodemailer'
import { db, dbReady } from '@/lib/db'
import { addLog, getLmSetting } from '@/lib/lm'
import { UNIT_LABELS } from '@/lib/lm-messages'

// ============================================================
// AXENTRO License Manager — البريد الصادر
// قالب إيميلات AXENTRO الرسمي:
// بادج ملوّن + جدول تفاصيل + QR "Scan Me > Click On Me"
// الإرسال عبر Gmail SMTP (App Password) — وبدون توثيق يُسجَّل وضع المحاكاة
// ============================================================

// ---------- تشفير App Password في قاعدة البيانات (AES-256-GCM) ----------
const LM_SECRET = process.env.LM_SECRET ?? 'axentro-license-manager-2026'
const SECRET_KEY = crypto.createHash('sha256').update(LM_SECRET).digest()

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', SECRET_KEY, iv)
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1.${iv.toString('base64')}.${tag.toString('base64')}.${ct.toString('base64')}`
}

function decryptSecret(stored: string): string {
  try {
    const [v, ivB64, tagB64, ctB64] = stored.split('.')
    if (v !== 'v1' || !ivB64 || !tagB64 || !ctB64) return ''
    const decipher = crypto.createDecipheriv('aes-256-gcm', SECRET_KEY, Buffer.from(ivB64, 'base64'))
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    return ''
  }
}

// ---------- حالة البريد ----------
export interface EmailStatusInfo {
  configured: boolean
  smtpUser: string
  smtpHost: string
  smtpPort: number
}

type SettingRow = {
  adminEmail: string
  brandLink: string
  smtpHost: string
  smtpPort: number
  smtpUser: string
  smtpPass: string
}

export function emailStatusInfo(s: SettingRow): EmailStatusInfo {
  return {
    configured: Boolean(s.smtpUser && s.smtpPass),
    smtpUser: s.smtpUser,
    smtpHost: s.smtpHost,
    smtpPort: s.smtpPort,
  }
}

function buildTransport(s: SettingRow): Transporter {
  const port = s.smtpPort || 465
  return nodemailer.createTransport({
    host: s.smtpHost || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: s.smtpUser, pass: decryptSecret(s.smtpPass) },
    connectionTimeout: 10000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  })
}

// ---------- تنسيق التواريخ (نفس صيغة الشيت: dd-MM-yyyy hh:mm a بتوقيت القاهرة) ----------
function fmtCairo(d: Date | string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(new Date(d))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('day')}-${get('month')}-${get('year')} ${get('hour')}:${get('minute')} ${get('dayPeriod')}`
}

function timeLeftText(ms: number): string {
  if (ms <= 0) return 'انتهى'
  const days = Math.floor(ms / 86400000)
  const hours = Math.floor((ms % 86400000) / 3600000)
  const mins = Math.floor((ms % 3600000) / 60000)
  let str = ''
  if (days > 0) str += `${days} يوم و `
  if (hours > 0) str += `${hours} ساعة و `
  str += `${mins} دقيقة`
  return str
}

// ---------- رابط صورة الـ QR الرسمية (الصورة المصممة بتاعة Axentro) ----------
// صورة ثابتة على الموقع — الرابط لازم يكون مطلق (Domain حقيقي) لأن الإيميل
// بيتفتح من Gmail عند العميل، مش من السيرفر اللي بيبعت — فمينفعش رابط نسبي
const QR_EMAIL_URL = process.env.NEXT_PUBLIC_QR_URL || 'https://license.axentro.site/email-qr.png'

function qrSrc(): string {
  return QR_EMAIL_URL
}

// ---------- روابط أكسنترو الرسمية الثابتة في كل الإيميلات ----------
// زر الإيميل: زيارة الموقع الإلكتروني ← https://axentro.site/
// صورة ورابط QR: صفحة التواصل ← https://axentro.site/links.html
const AXENTRO_SITE_URL = 'https://axentro.site/'
const AXENTRO_LINKS_URL = 'https://axentro.site/links.html'


// ---------- توقيع Axentro الشخصي وصوره المضمّنة داخل الرسالة ----------
function getEmailSignatureAttachments() {
  return Object.values(AXENTRO_EMAIL_SIGNATURE_ASSETS).map((asset) => ({
    filename: asset.filename,
    content: Buffer.from(asset.base64, 'base64'),
    contentType: asset.contentType,
    cid: asset.cid,
    contentDisposition: 'inline' as const,
  }))
}

// ---------- أنواع القالب ----------
export type EmailKind = 'new' | 'lifetime' | 'renewed' | 'warning' | 'expired'

// ═══ القالب الموحّد — نسخة طبق الأصل من getEmailTemplate القديم ═══
export function renderEmailHtml(data: {
  kind: EmailKind
  projectName: string
  message: string
  title: string
  details: Array<{ label: string; value: string }>
  footerMessage: string
  buttonText: string
  buttonLink: string
  qrLink: string
  qrSrc: string
}): string {
  const isWarn = data.kind === 'warning'
  const isExp = data.kind === 'expired'
  const isLife = data.kind === 'lifetime'
  const badge = isWarn
    ? 'تنبيه انتهاء اشتراك'
    : isExp
      ? 'انتهى الاشتراك'
      : isLife
        ? 'ترخيص مدى الحياة'
        : 'اشتراك جديد مُفعّل'
  const badgeColor = isWarn ? '#c0392b' : isExp ? '#7a1f1f' : '#0a0a0a'
  const titleEmoji = isWarn ? '⚠️' : isExp ? '🛑' : isLife ? '🎉' : '✨'
  return `
  <div style="font-family:'Tajawal','Segoe UI',Arial,sans-serif;background:#f0f0f0;padding:24px 12px;direction:rtl">
  <table width="600" align="center" style="max-width:600px;width:100%;background:#fff;border-collapse:collapse">
    <tr><td style="background:#0a0a0a;padding:34px 20px;text-align:center">
      <p style="font-size:28px;font-weight:800;letter-spacing:6px;color:#fff;margin:0;direction:ltr">AXENTRO<span style="font-size:12px;vertical-align:super">®</span></p>
      <p style="font-size:13px;color:#999;margin:8px 0 0">برنامج ${data.projectName} — إدارة الاشتراكات</p>
    </td></tr>
    <tr><td style="padding:28px 30px 8px">
      <span style="display:inline-block;background:${badgeColor};color:#fff;font-size:11px;font-weight:800;padding:5px 14px;margin-bottom:14px">${badge}</span>
      <h1 style="font-size:23px;font-weight:800;color:#111;margin:0 0 10px">${titleEmoji} ${data.title}</h1>
      <p style="font-size:14.5px;color:#555;margin:0;line-height:1.9">${data.message}</p>
    </td></tr>
    <tr><td style="padding:16px 30px">
      <table width="100%" style="border:1px solid #e7e7e7;border-collapse:collapse">
        ${data.details
          .map(
            (item) => `
        <tr><td style="padding:11px 16px;border-bottom:1px solid #f0f0f0">
          <p style="font-size:11px;color:#999;margin:0 0 2px">${item.label}</p>
          <p style="font-size:14px;font-weight:700;color:#111;margin:0;direction:ltr;text-align:right">${item.value}</p>
        </td></tr>`
          )
          .join('')}
      </table>
    </td></tr>
    <tr><td style="padding:8px 30px 26px">
      <p style="font-size:13px;color:#777;margin:0 0 16px;line-height:1.8">${data.footerMessage}</p>
      <a href="${data.buttonLink}" target="_blank" style="display:block;background:#0a0a0a;color:#fff;text-align:center;padding:14px;font-size:14px;font-weight:800;text-decoration:none;direction:ltr">${data.buttonText} →</a>
    </td></tr>
    <!-- AXENTRO PERSONAL SIGNATURE: added without changing the existing email content -->
    <tr><td style="padding:0 30px 24px;background:#fff">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;border-top:1px solid #e7e7e7;direction:ltr;text-align:left">
        <tr>
          <td colspan="2" style="padding:17px 0 13px">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">
              <tr>
                <td width="98" valign="middle" style="width:98px;padding:0 16px 0 0">
                  <img src="cid:axentro-signature-logo" width="82" height="82" alt="AXENTRO" style="display:block;width:82px;height:82px;border:2px solid #9dff00;border-radius:50%;object-fit:cover">
                </td>
                <td valign="middle" style="font-family:Arial,Helvetica,sans-serif;color:#111">
                  <p style="font-size:17px;line-height:21px;font-weight:800;margin:0;color:#0a0a0a">AHMED HAMOUDA</p>
                  <p style="font-size:11px;line-height:16px;font-weight:700;margin:3px 0 0;color:#333">FOUNDER &amp; CEO</p>
                  <p style="font-size:10px;line-height:15px;margin:0;color:#555">TECHNOLOGY &amp; DIGITAL SOLUTIONS</p>
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:7px 0 0">
                    <tr><td style="font-size:11px;line-height:17px;color:#9dff00;padding-right:7px">☎</td><td style="font-family:Arial,sans-serif;font-size:11px;line-height:17px;color:#222"><a href="tel:+201146476993" style="color:#222;text-decoration:none">+20 1146476993</a></td></tr>
                    <tr><td style="font-size:11px;line-height:17px;color:#9dff00;padding-right:7px">✉</td><td style="font-family:Arial,sans-serif;font-size:11px;line-height:17px;color:#222"><a href="mailto:axentroofficial@gmail.com" style="color:#222;text-decoration:none">axentroofficial@gmail.com</a></td></tr>
                    <tr><td style="font-size:11px;line-height:17px;color:#9dff00;padding-right:7px">⌂</td><td style="font-family:Arial,sans-serif;font-size:11px;line-height:17px;color:#222"><a href="https://axentro.site/" style="color:#222;text-decoration:none">https://axentro.site/</a></td></tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr><td colspan="2" style="border-top:1px solid #e7e7e7;padding:10px 0 0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse">
            <tr>
              <td valign="middle" style="font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:16px;font-weight:800;letter-spacing:1.1px;color:#0a0a0a">CONTROL • BUILD • GROW</td>
              <td align="right" valign="middle" style="text-align:right;white-space:nowrap">
                <a href="https://www.facebook.com/Axentro.Site/" target="_blank" style="display:inline-block;margin-left:5px;text-decoration:none"><img src="cid:axentro-signature-facebook" width="27" height="27" alt="Facebook" style="display:block;width:27px;height:27px;border:0"></a>
                <a href="https://www.instagram.com/axentro.official/" target="_blank" style="display:inline-block;margin-left:5px;text-decoration:none"><img src="cid:axentro-signature-instagram" width="27" height="27" alt="Instagram" style="display:block;width:27px;height:27px;border:0"></a>
                <a href="https://wa.me/201146476993" target="_blank" style="display:inline-block;margin-left:5px;text-decoration:none"><img src="cid:axentro-signature-whatsapp" width="27" height="27" alt="WhatsApp" style="display:block;width:27px;height:27px;border:0"></a>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
    <!-- END AXENTRO PERSONAL SIGNATURE -->

    <tr><td style="background:#0a0a0a;padding:26px;text-align:center">
      <p style="font-size:11px;color:#666;margin:0;direction:ltr">© ${new Date().getFullYear()} Axentro – All Rights Reserved</p>
      <p style="font-size:11px;color:#666;margin:4px 0 14px;direction:ltr">Powered by Axentro System</p>
      <a href="${data.qrLink}" target="_blank"><img src="${data.qrSrc}" width="80" height="80" alt="QR" style="border:2px solid #fff;padding:4px;background:#fff;display:block;margin:0 auto"></a>
      <p style="font-size:9.5px;color:#666;margin:8px 0 0;font-weight:700;letter-spacing:1px;direction:ltr">Scan Me &gt; Click On Me</p>
    </td></tr>
  </table>
  </div>`
}

// ---------- الإرسال الفعلي + التسجيل ----------
export interface EmailSendResult {
  status: 'sent' | 'failed' | 'simulated'
  error?: string
}

async function recordLog(entry: {
  licenseId: string | null
  kind: string
  toEmail: string
  subject: string
  status: string
  error?: string
}): Promise<void> {
  try {
    await db.emailLog.create({
      data: {
        licenseId: entry.licenseId,
        kind: entry.kind,
        toEmail: entry.toEmail,
        subject: entry.subject,
        status: entry.status,
        error: entry.error ?? null,
      },
    })
  } catch (e) {
    console.error('[lm-email] log failed:', e)
  }
}

async function deliver(opts: {
  setting: SettingRow
  recipients: Array<string | null | undefined>
  subject: string
  html: string
  kind: EmailKind | 'test'
  licenseId: string | null
}): Promise<EmailSendResult> {
  const list = [...new Set(opts.recipients.map((r) => String(r ?? '').trim()).filter(Boolean))]
  if (list.length === 0) return { status: 'simulated', error: 'لا يوجد بريد مستلم' }

  // البريد مش مفعّل → وضع المحاكاة: يُسجّل في السجل بدون إرسال فعلي
  const status = emailStatusInfo(opts.setting)
  if (!status.configured) {
    for (const to of list) {
      await recordLog({
        licenseId: opts.licenseId,
        kind: opts.kind,
        toEmail: to,
        subject: opts.subject,
        status: 'simulated',
      })
    }
    return { status: 'simulated' }
  }

  let transport: Transporter
  try {
    transport = buildTransport(opts.setting)
  } catch (e) {
    const err = e instanceof Error ? e.message : 'تعذر تجهيز الاتصال'
    for (const to of list) {
      await recordLog({ licenseId: opts.licenseId, kind: opts.kind, toEmail: to, subject: opts.subject, status: 'failed', error: err })
    }
    return { status: 'failed', error: err }
  }

  let last: EmailSendResult = { status: 'sent' }
  for (const to of list) {
    try {
      await transport.sendMail({
        from: `"AXENTRO®" <${opts.setting.smtpUser}>`,
        to,
        subject: opts.subject,
        html: opts.html,
        attachments: getEmailSignatureAttachments(),
      })
      await recordLog({ licenseId: opts.licenseId, kind: opts.kind, toEmail: to, subject: opts.subject, status: 'sent' })
      last = { status: 'sent' }
    } catch (e) {
      const err = e instanceof Error ? e.message : 'فشل الإرسال'
      console.error('[lm-email] send failed to', to, err)
      await recordLog({ licenseId: opts.licenseId, kind: opts.kind, toEmail: to, subject: opts.subject, status: 'failed', error: err })
      last = { status: 'failed', error: err }
    }
  }
  return last
}

// ---------- سياق الترخيص المُمرر للإيميلات ----------
export interface LicenseEmailCtx {
  id: string
  key: string
  clientName: string
  clientEmail: string | null
  startDate: Date
  endDate: Date | null
  durationUnit: string
  durationValue: number
  project: { name: string }
}

/** يبعت لكل المستلمين (المدير + بريد العميل) — نفس sendToRecipients القديم */
export async function sendLicenseEmail(
  kind: EmailKind,
  l: LicenseEmailCtx,
  opts: { addedValue?: number; addedUnit?: string; newEnd?: Date; remainingMs?: number }
): Promise<EmailSendResult> {
  await dbReady()
  const setting = await getLmSetting()
  const project = l.project.name
  const unitAr = UNIT_LABELS[opts.addedUnit ?? l.durationUnit] ?? (opts.addedUnit ?? l.durationUnit)
  const qr = qrSrc()
  // الزر ← الموقع الرئيسي | الـ QR ← صفحة اللينكات (روابط رسمية ثابتة)
  const buttonLink = AXENTRO_SITE_URL
  const qrLink = AXENTRO_LINKS_URL

  let subject: string
  let tpl: Parameters<typeof renderEmailHtml>[0]

  if (kind === 'new') {
    subject = `✨ اشتراك جديد: ${l.clientName} — مفتاح التفعيل ${l.key}`
    tpl = {
      kind,
      projectName: project,
      title: 'تم تفعيل اشتراك جديد في برنامج ' + project,
      message: `تم تفعيل اشتراك جديد للعميل <strong>${l.clientName}</strong> بنجاح. احتفظ بمفتاح الترخيص — هو اللي هيُستخدم لتفعيل البرنامج.`,
      details: [
        { label: 'اسم العميل', value: l.clientName },
        { label: 'مفتاح الترخيص', value: l.key },
        { label: 'المدة', value: `${l.durationValue} ${unitAr}` },
        { label: 'تاريخ البدء', value: fmtCairo(l.startDate) },
        { label: 'تاريخ الانتهاء', value: l.endDate ? fmtCairo(l.endDate) : 'غير محدود' },
      ],
      footerMessage:
        'المفتاح يعمل على جهاز واحد فقط. هذا الاشتراك ساري المفعول حتى تاريخ الانتهاء.',
      buttonText: 'زيارة الموقع الإلكتروني',
      buttonLink,
      qrLink,
      qrSrc: qr,
    }
  } else if (kind === 'lifetime') {
    subject = `🎉 ترخيص مدى الحياة تم تفعيله لـ ${l.clientName}`
    tpl = {
      kind,
      projectName: project,
      title: 'تم تفعيل ترخيص مدى الحياة',
      message: `تهانينا! تم تفعيل اشتراك <strong>مدى الحياة</strong> للعميل <strong>${l.clientName}</strong>.`,
      details: [
        { label: 'مفتاح الترخيص', value: l.key },
        { label: 'تاريخ البدء', value: fmtCairo(l.startDate) },
        { label: 'تاريخ الانتهاء', value: 'غير محدود (مفعّل للأبد)' },
      ],
      footerMessage: 'هذا الترخيص مفعّل بشكل دائم ولا يحتاج إلى تجديد.',
      buttonText: 'زيارة الموقع الإلكتروني',
      buttonLink,
      qrLink,
      qrSrc: qr,
    }
  } else if (kind === 'renewed') {
    const added = opts.addedValue ?? 1
    subject = `🔄 تجديد اشتراك: ${l.clientName} (+${added} ${unitAr})`
    tpl = {
      kind,
      projectName: project,
      title: 'تم تجديد الاشتراك',
      message: `تم تجديد اشتراك <strong>${l.clientName}</strong> في برنامج ${project} بنجاح.`,
      details: [
        { label: 'مفتاح الترخيص', value: l.key },
        { label: 'المدة المضافة', value: `${added} ${unitAr}` },
        { label: 'تاريخ الانتهاء الجديد', value: (opts.newEnd ?? l.endDate) ? fmtCairo((opts.newEnd ?? l.endDate) as Date) : '—' },
      ],
      footerMessage: 'شكراً لثقتكم المستمرة في Axentro.',
      buttonText: 'زيارة الموقع الإلكتروني',
      buttonLink,
      qrLink,
      qrSrc: qr,
    }
  } else if (kind === 'warning') {
    subject = `⚠️ تنبيه: اشتراك ${l.clientName} على وشك الانتهاء`
    tpl = {
      kind,
      projectName: project,
      title: 'تنبيه اقتراب انتهاء الاشتراك',
      message: `نود إعلامكم بأن اشتراك <strong>${l.clientName}</strong> في برنامج ${project} سيتم انتهاؤه قريبًا.`,
      details: [
        { label: 'مفتاح الترخيص', value: l.key },
        { label: 'تاريخ الانتهاء', value: l.endDate ? fmtCairo(l.endDate) : '—' },
        {
          label: 'الوقت المتبقي',
          value: timeLeftText(opts.remainingMs ?? (l.endDate ? l.endDate.getTime() - Date.now() : 0)),
        },
      ],
      footerMessage: 'يرجى التواصل معنا لتجديد الاشتراك.',
      buttonText: 'زيارة الموقع الإلكتروني',
      buttonLink,
      qrLink,
      qrSrc: qr,
    }
  } else {
    subject = `🛑 انتهى اشتراك: ${l.clientName}`
    tpl = {
      kind,
      projectName: project,
      title: 'انتهى الاشتراك بالكامل',
      message: `انتهى اشتراك <strong>${l.clientName}</strong> في برنامج ${project}. النظام لن يعمل إلا بعد التجديد.`,
      details: [
        { label: 'مفتاح الترخيص', value: l.key },
        { label: 'انتهى في', value: l.endDate ? fmtCairo(l.endDate) : '—' },
      ],
      footerMessage: 'يُرجى التواصل معنا لتجديد الاشتراك.',
      buttonText: 'زيارة الموقع الإلكتروني',
      buttonLink,
      qrLink,
      qrSrc: qr,
    }
  }

  const html = renderEmailHtml(tpl)
  return deliver({
    setting,
    recipients: [setting.adminEmail, l.clientEmail],
    subject,
    html,
    kind,
    licenseId: l.id,
  })
}

// ---------- إيميل تجريبي من الإعدادات ----------
export async function sendTestEmail(): Promise<EmailSendResult> {
  await dbReady()
  const setting = await getLmSetting()
  const html = renderEmailHtml({
    kind: 'new',
    projectName: 'اختبار البريد',
    title: 'إيميل تجريبي — كل حاجة شغالة',
    message:
      'ده إيميل تجريبي اتبعث من <strong>Axentro License Manager</strong> عشان تتأكد إن البريد الصادر مفعّل وبيوصلك بنفس قالب النظام القديم.',
    details: [
      { label: 'نوع الإيميل', value: 'تجربة إعداد البريد' },
      { label: 'وقت الإرسال', value: fmtCairo(new Date()) },
      { label: 'المُرسِل', value: setting.smtpUser },
    ],
    footerMessage: 'لو وصلتك الرسالة دي يبقى نظام الإيميلات جاهز يعمل بنفس طريقة الشيت القديم.',
    buttonText: 'زيارة الموقع الإلكتروني',
    buttonLink: AXENTRO_SITE_URL,
    qrLink: AXENTRO_LINKS_URL,
    qrSrc: qrSrc(),
  })
  return deliver({
    setting,
    recipients: [setting.adminEmail],
    subject: `🧪 إيميل تجريبي من Axentro License Manager — ${fmtCairo(new Date())}`,
    html,
    kind: 'test',
    licenseId: null,
  })
}

// ============================================================
// فحص وإرسال التنبيهات — نفس checkAndSendAlerts القديم
// تنبيه قبل الانتهاء بنسبة المدة + رسالة انتهاء + تحويل الحالة
// ============================================================
export interface AlertScanResult {
  warnings: number
  expired: number
}

/** يُنفَّذ عند فتح اللوحة — بخانة اختناق لمنع تكرار الفحص */
let lastScanAt = 0

export async function maybeCheckAlerts(): Promise<AlertScanResult | null> {
  if (Date.now() - lastScanAt < 5 * 60000) return null
  lastScanAt = Date.now()
  try {
    return await checkAndSendAlerts()
  } catch (e) {
    console.error('[lm-email] background alert scan failed:', e)
    return null
  }
}

export async function checkAndSendAlerts(): Promise<AlertScanResult> {
  await dbReady()
  const setting = await getLmSetting()
  const now = new Date()

  const candidates = await db.license.findMany({
    where: { status: 'Active', durationUnit: { not: 'lifetime' }, endDate: { not: null } },
    include: { project: { select: { name: true } } },
  })

  let warnings = 0
  let expired = 0

  for (const l of candidates) {
    if (!l.endDate) continue
    const remaining = l.endDate.getTime() - now.getTime()
    const span = Math.abs(l.endDate.getTime() - l.startDate.getTime())

    if (remaining <= 0) {
      // انتهى — الحجز بحالة Active يمنع الإرسال المكرر عند تزامن طلبين
      const claimed = await db.license.updateMany({
        where: { id: l.id, status: 'Active' },
        data: { status: 'Expired', alertSentAt: now },
      })
      if (claimed.count === 1) {
        await addLog(l.id, 'expired', 'تحويل تلقائي: انتهت المدة')
        await sendLicenseEmail('expired', l, {})
        expired++
      }
      continue
    }

    const triggerAt = l.endDate.getTime() - (span * setting.alertPercent) / 100
    if (now.getTime() >= triggerAt && !l.alertSentAt) {
      // حجز alertSentAt أولًا (ذريًا) — يمنع تنبيهين لنفس الترخيص
      const claimed = await db.license.updateMany({
        where: { id: l.id, alertSentAt: null },
        data: { alertSentAt: now },
      })
      if (claimed.count === 1) {
        await addLog(l.id, 'alerted', `تنبيه تلقائي قبل الانتهاء بنسبة ${setting.alertPercent}% من المدة`)
        await sendLicenseEmail('warning', l, { remainingMs: remaining })
        warnings++
      }
    }
  }

  return { warnings, expired }
}

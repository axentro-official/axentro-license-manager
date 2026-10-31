# AXENTRO License Manager 🔐

**لوحة إدارة تراخيص موحّدة لكل مشاريع Axentro** — بديل احترافي كامل لشيت Google القديم.

مفتاح واحد باسم Axentro (`AX-XXXX-XXXX-XXXX`) + قفل بصمة جهاز + نقطة تحقق واحدة (`/api/verify`) تشتغل مع أي برنامج من أي مكان، مع **سحب بيانات جهاز العميل كاملة** (IP · الموقع الجغرافي · نظام التشغيل · المتصفح · نوع الجهاز) وتظهر حرفيًا داخل اللوحة.

---

## ✨ المميزات

| الميزة | التفاصيل |
|---|---|
| 🔑 مفاتيح موحّدة | كل التراخيص بمفتاح `AX-` باسم Axentro (واستيراد مفاتيح `ZG-` القديمة من الشيت) |
| 🔒 قفل بصمة الجهاز | أول جهاز يفعّل المفتاح يُقفل عليه — أي جهاز تاني يُرفض (`locked`) |
| 🌍 بيانات الجهاز | مع كل تحقق: IP + الدولة + المدينة (GeoIP) + نظام التشغيل + المتصفح + نوع الجهاز + الشاشة + المنطقة الزمنية + اللغة |
| 📊 لوحة تحكم | نظرة عامة · تراخيص · مشاريع · تنبيهات قبل الانتهاء · إعدادات · وثائق API |
| 🛡️ حماية | جلسات مشفّرة HMAC + كلمة مرور scrypt + حدّ 120 طلب/دقيقة لكل IP على `/api/verify` |
| ☁️ جاهز للنشر | Vercel + Turso (قاعدة ثابتة لا تضيع) — خطوات مفصّلة تحت |

---

## 🗂️ هيكل المشروع

```
axentro-license-manager/
├── prisma/schema.prisma          # جداول: Project, License, VerifyEvent, LicenseLog, AdminSetting
├── src/
│   ├── app/
│   │   ├── page.tsx              # اللوحة (شاشة تحميل بهوية Axentro + تسجيل دخول)
│   │   └── api/
│   │       ├── verify/           # ⭐ نقطة التحقق الموحدة لكل المشاريع
│   │       └── lm/               # واجهات اللوحة (تراخيص/مشاريع/عملاء/إعدادات...)
│   ├── components/
│   │   ├── axentro/wordmark.tsx  # شعار AXENTRO الرسمي المشترك
│   │   └── licenses/             # أقسام اللوحة
│   └── lib/
│       ├── device.ts             # ⭐ تحليل User-Agent + GeoIP (ipwho.is)
│       ├── lm.ts                 # منطق التراخيص + توليد المفاتيح
│       ├── lm-session.ts         # جلسات الأدمن (HMAC)
│       └── rate-limit.ts         # الحماية من الفيضان
├── public/qr.png                 # QR الموحد (صفحة روابط Axentro)
└── scripts/turso-push.ts         # رفع الجداول إلى Turso
```

---

## 🖥️ التشغيل المحلي

```bash
# 1) تثبيت الحزم
bun install        # أو npm install

# 2) إعداد البيئة
cp .env.example .env
#   DATABASE_URL=file:./db/custom.db  (كافية للتطوير)

# 3) إنشاء قاعدة البيانات
bun run db:push

# 4) تشغيل
bun run dev        # → http://localhost:3000
```

**أول دخول:** كلمة المرور الافتراضية `ZG2026@` — ⚠️ غيّرها فورًا من **الإعدادات** بعد أول تسجيل دخول.

---

## 🚀 خطوات النشر (GitHub + Vercel + Turso) — بالترتيب

### الخطوة 1️⃣ — إنشاء الريبو على GitHub (خاص)

الاسم الرسمي المقترح: **`axentro-license-manager`**

**طريقة سهلة من الموقع:**
1. افتح [github.com/new](https://github.com/new)
2. Repository name: `axentro-license-manager`
3. اختر **Private** ✅ (مهم جدًا — لوحة خاصة بيك)
4. **لا تختر** أي Initialize (بدون README/بدون .gitignore — هترفع ملفات جاهزة)
5. Create repository

**ثم من جهازك (بعد فك ضغط الملف المرسل):**
```bash
cd axentro-license-manager
git init
git add .
git commit -m "AXENTRO License Manager v1.0"
git branch -M main
git remote add origin https://github.com/axentroofficial/axentro-license-manager.git
git push -u origin main
```

> ملحوظة: ملف `.gitignore` جاهز داخل المشروع — لن يُرفع `node_modules` ولا قاعدة البيانات المحلية ولا `.env`.

### الخطوة 2️⃣ — إنشاء قاعدة Turso (عشان التراخيص ما تضيعش أبدًا)

قاعدة SQLite المحلية بتضيء مع كل نشر على Vercel — الحل الرسمي: **Turso** (نفس SQLite لكن سحابية ومجانية).

```bash
# تثبيت Turso CLI
curl -sSfL https://get.tur.so/install.sh | bash      # لينكس/ماك
# أو: brew install tursodatabase/tap/turso            # ماك

turso auth signup                                     # إنشاء حساب مجاني

# إنشاء القاعدة والجدول
turso db create axentro-licenses
turso db show axentro-licenses --url                  # → TURSO_DATABASE_URL
turso db tokens create axentro-licenses               # → TURSO_AUTH_TOKEN
```

**رفع الجداول إلى Turso:** ضع القيمتين في `.env` محليًا ثم:
```bash
bun run db:push:turso
```
هيولّد SQL من `prisma/schema.prisma` وينفّذه على Turso مباشرة — الجداول جاهزة في ثواني.

### الخطوة 3️⃣ — النشر على Vercel

1. افتح [vercel.com/new](https://vercel.com/new) وسجّل بنفس حساب GitHub
2. اضغط **Import** على مستودع `axentro-license-manager`
3. Framework: هيكتشف **Next.js** تلقائيًا — سيبه زي ما هو
4. قبل الضغط على Deploy افتح **Environment Variables** وأضف:

| المتغير | القيمة | ملاحظة |
|---|---|---|
| `LM_SECRET` | نفّذ `openssl rand -hex 32` وضع الناتج | مفتاح تشفير الجلسات — **إلزامي** |
| `TURSO_DATABASE_URL` | `libsql://axentro-licenses-…turso.io` | من الخطوة 2 |
| `TURSO_AUTH_TOKEN` | التوكن من الخطوة 2 | من الخطوة 2 |
| `DATABASE_URL` | `file:./db/custom.db` | احتياطي — Turso بتتفعّل تلقائيًا عند وجود القيمتين فوق |

5. اضغط **Deploy** ⏱️ (أول بناء ~2 دقيقة)

### الخطوة 4️⃣ — ربط الدومين

في Vercel: **Settings → Domains → Add** واكتب `license.axentro.site`
ثم في لوحة الدومين عند مزوّد الخدمة أضف سجل DNS:

| النوع | الاسم | القيمة |
|---|---|---|
| CNAME | `license` | `cname.vercel-dns.com` |

بعد ما الـ SSL يتفعّل أوتوماتيك — رابطك النهائي:
**`https://license.axentro.site`** 🎉

### الخطوة 5️⃣ — بعد أول نشر (مهم)

1. ادخل على الرابط وسجّل بكلمة `ZG2026@`
2. **الإعدادات → غيّر كلمة المرور فورًا**
3. استورد التراخيص القديمة: **التراخيص → استيراد من Google Sheets**

---

## 🔌 نقطة التحقق الموحدة — `/api/verify`

رابط واحد لكل المشاريع — أي برنامج يعمل POST (أو GET) بسيط:

```
POST https://license.axentro.site/api/verify
Content-Type: application/json

{
  "key": "AX-XXXX-XXXX-XXXX",
  "fp": "بصمة الجهاز (ثابتة لكل جهاز)",
  "screen": "1920x1080",        // اختياري
  "tz": "Africa/Cairo",          // اختياري
  "lang": "ar-EG"                // اختياري
}
```

**الاستجابة:**

```json
{
  "status": "active",
  "client": "اسم العميل",
  "project": "اسم المشروع",
  "is_lifetime": false,
  "days_left": 91, "hours_left": 23, "minutes_left": 59,
  "expires_at": "2027-01-31T11:21:55.801Z",
  "server_time": "2026-10-31T11:22:08.422Z"
}
```

| status | المعنى | تصرّف برنامجك |
|---|---|---|
| `active` | ساري | شغّل البرنامج |
| `locked` | المفتاح مقفول على جهاز آخر | أوقف التشغيل + رسالة تواصل مع Axentro |
| `suspended` | موقوف إداريًا | أوقف التشغيل |
| `expired` | انتهت المدة | شاشة تجديد |
| `invalid` | المفتاح غير موجود | شاشة مفتاح خاطئ |

**مثال جاهز (JavaScript — يشتغل في أي برنامج):**

```js
async function checkLicense(key, fp) {
  const res = await fetch('https://license.axentro.site/api/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key,
      fp,                                          // بصمة ثابتة: UUID محفوظ مثلاً
      screen: `${screen.width}x${screen.height}`,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      lang: navigator.language,
    }),
  })
  return res.json() // status === 'active' ? شغّل : أوقف
}
```

> 🔎 مع كل تحقق ناجح تُسجَّل بيانات الجهاز (IP + الدولة + المدينة + النظام + المتصفح + نوع الجهاز) وتظهر داخل اللوحة في جدول التراخيص + نافذة تفاصيل كل ترخيص + سجل التحققات.

**الحماية:** `CORS` مفتوح لكل المواقع + حدّ **120 طلب/دقيقة لكل IP** (كافٍ لأي برنامج حقيقي يتحقق مرة كل دقائق) + بصمة تُقفل مرة واحدة.

---

## 🧭 الاستيراد من Google Sheets (التراخيص القديمة)

**التراخيص → استيراد من Google Sheets** — الصق CSV من الشيت القديم:
المفاتيح القديمة `ZG-…` تُستورد كما هي (تعمل على نفس `/api/verify`)، والمفاتيح الجديدة كلها `AX-…`.

---

## 🛡️ ملاحظات أمنية

- الريبو **Private** + الكود على Vercel فقط — قاعدة البيانات غير قابلة للتنزيل من الخارج
- الجلسات: كوكي `httpOnly` موقّع HMAC بمفتاح `LM_SECRET`
- كلمات المرور: scrypt + salt
- أي عمل تدميري في اللوحة مسجّل في **سجل النشاط** (LicenseLog)
- GeoIP عبر `ipwho.is` (مجاني، مع كاش 24 ساعة) — لا يُعطّل التحقق أبدًا عند فشله

---

## 📞 الدعم

**Axentro** — [axentro.site/links.html](https://axentro.site/links.html)
✉️ axentroofficial@gmail.com

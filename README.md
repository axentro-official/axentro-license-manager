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
| ☁️ جاهز للنشر | Vercel + Neon Postgres — **الجداول تتعمل تلقائيًا** وكل الخطوات من المتصفح بدون أوامر |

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
│       ├── bootstrap-schema.ts   # ⭐ إنشاء الجداول تلقائيًا أول تشغيل
│       ├── db.ts                 # عميل Prisma + ضبط Neon تلقائيًا
│       ├── lm.ts                 # منطق التراخيص + توليد المفاتيح
│       ├── lm-session.ts         # جلسات الأدمن (HMAC)
│       └── rate-limit.ts         # الحماية من الفيضان
└── public/qr.png                 # QR الموحد (صفحة روابط Axentro)
```

---

## 🖥️ التشغيل المحلي (اختياري)

```bash
bun install
cp .env.example .env   # وضع رابط Postgres داخل .env (Neon أو محلي)
bun run dev            # → http://localhost:3000
```

**أول دخول:** كلمة المرور الافتراضية `ZG2026@` — ⚠️ غيّرها فورًا من **الإعدادات** بعد أول تسجيل دخول.

---

## 🚀 خطوات النشر — كلها من المتصفح بدون أوامر

### الخطوة 1️⃣ — الريبو على GitHub (خاص) ✅

تم — الريبو `axentro-license-manager` **Private** موجود بالفعل.

### الخطوة 2️⃣ — قاعدة بيانات Neon (مجانية — 5 دقائق من المتصفح)

Neon هي قاعدة Postgres سحابية — هي "الشيت الجديد" اللي هيحفظ تراخيصك للأبد:

1. افتح **https://neon.com** → اضغط **Sign Up** → اختر **Continue with GitHub** وسجّل بحسابك
2. بعد الدخول: **Create project** → Project name: `axentro-licenses` → Cloud region: سيبه الافتراضي (أو اختار أوروبا) → **Create**
3. هتظهرلك شاشة فيها **Connection string** — اضغط عليها تنسخ السطر الشكله كده:

```
postgresql://neondb_owner:xxxxx@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require
```

4. احفظ السطر ده في Notepad — ده `DATABASE_URL` بتاعك

> ✨ **ملحوظة مهمة:** مش محتاج تعمل أي جداول ولا تنفذ أي SQL — **الجداول كلها بتتعمل تلقائيًا** أول مرة اللوحة تشتغل. ولو حابب تتفرج على بياناتك في أي وقت، جوه Neon فيه **Tables** و **SQL Editor** جاهزين.

### الخطوة 3️⃣ — النشر على Vercel

1. افتح [vercel.com/new](https://vercel.com/new) وسجّل بنفس حساب GitHub
2. اضغط **Import** على مستودع `axentro-license-manager`
3. Framework: هيكتشف **Next.js** تلقائيًا — سيبه زي ما هو
4. قبل الضغط على **Deploy** افتح **Environment Variables** وأضف اتنين بس:

| المتغير | القيمة |
|---|---|
| `DATABASE_URL` | رابط Neon اللي في Notepad |
| `LM_SECRET` | مفتاح تشفير طويل فريد — مثال: `c42a7a1be35b79bf002f6fc732aca79e9280edbe967bc3dd3436ef58e0f382d6` |

5. اضغط **Deploy** ⏱️ (أول بناء ~2 دقيقة)

> لو المشروع متعمل مسبقًا على Vercel: حط المتغيرات من **Settings → Environment Variables** وبعدها من تبويب **Deployments** اضغط ⋯ → **Redeploy**.

### الخطوة 4️⃣ — أول تشغيل (مهم)

1. افتح رابط Vercel وسجّل بكلمة `ZG2026@`
2. **الإعدادات → غيّر كلمة المرور فورًا** 🔐
3. استورد التراخيص القديمة: **التراخيص → استيراد من Google Sheets** (انسخ محتوى الشيت القديم كامل والصقه)

### الخطوة 5️⃣ — ربط الدومين (اختياري)

في Vercel: **Settings → Domains → Add** واكتب `license.axentro.site`
ثم عند مزوّد الدومين أضف سجل DNS:

| النوع | الاسم | القيمة |
|---|---|---|
| CNAME | `license` | `cname.vercel-dns.com` |

بعد ما الـ SSL يتفعّل أوتوماتيك — رابطك النهائي: **`https://license.axentro.site`** 🎉

---

## 🔌 نقطة التحقق الموحدة — `/api/verify`

رابط واحد لكل المشاريع — أي برنامج يعمل POST (أو GET) بسيط:

```
POST https://license.axentro.site/api/verify
Content-Type: application/json

{
  "key": "AX-XXXX-XXXX-XXXX",
  "fp": "بصمة الجهاز (ثابتة لكل جهاز، إلزامية)",
  "nonce": "قيمة عشوائية جديدة مع كل طلب",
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
  "server_time": "2026-10-31T11:22:08.422Z",
  "nonce": "نفس القيمة اللي بعتها البرنامج",
  "sig": "توقيع Ed25519 بصيغة base64",
  "sig_alg": "ed25519"
}
```

**التوقيع:** النص الموقّع هو `v1|key|fp|status|expires_at|server_time|nonce`. المفتاح العام موجود في اللوحة (رابط التحقق API)، وبرنامجك يتحقق بيه إن الرد صادر من Axentro فعلًا وإن الـ nonce هو نفسه اللي بعته.

| status | المعنى | تصرّف برنامجك |
|---|---|---|
| `active` | ساري | شغّل البرنامج |
| `locked` | المفتاح مقفول على جهاز آخر | أوقف التشغيل + رسالة تواصل مع Axentro |
| `suspended` | موقوف إداريًا | أوقف التشغيل |
| `expired` | انتهت المدة | شاشة تجديد |
| `invalid` | المفتاح غير موجود | شاشة مفتاح خاطئ |
| `error` | طلب ناقص (مفتاح أو بصمة جهاز مفقودة) | راجع إعداد البرنامج |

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

**التراخيص → استيراد من Google Sheets** — الصق صفوف الشيت القديم مباشرة (Ctrl+C من الشيت والصق في اللوحة):
المفاتيح القديمة `ZG-…` تُستورد كما هي مع عملاءها وتواريخها وبصمات أجهزتها، وتعمل على نفس `/api/verify`.

---

## 🛡️ ملاحظات أمنية

- الريبو **Private** + الكود على Vercel فقط — قاعدة البيانات غير قابلة للتنزيل من الخارج
- الجلسات: كوكي `httpOnly` + `Secure` + `SameSite=Strict` موقّع HMAC بمفتاح مشتق من `LM_SECRET` وهاش كلمة المرور (تغيير كلمة المرور يلغي كل الجلسات)
- قفل دخول دائم في قاعدة البيانات: 10 محاولات خاطئة = قفل 15 دقيقة يتضاعف حتى 4 ساعات (يشمل زر الطوارئ في البرامج)
- كل رد من `/api/verify` موقّع رقميًا Ed25519 (المفتاح الخاص لا يغادر السيرفر)
- البصمة إلزامية والقفل على أول جهاز يتم بشكل ذري (مستحيل جهازين يتفعّلوا بنفس المفتاح)
- ترويسات حماية: CSP + HSTS + منع التأطير، واللوحة غير قابلة للفهرسة
- كلمات المرور: scrypt + salt
- أي عمل تدميري في اللوحة مسجّل في **سجل النشاط** (LicenseLog)
- GeoIP عبر `ipwho.is` (مجاني، مع كاش 24 ساعة) — لا يُعطّل التحقق أبدًا عند فشله
- اتصال Neon مؤمّن بـ SSL ويستخدم Connection Pooling تلقائيًا

---

## 📞 الدعم

**Axentro** — [axentro.site/links.html](https://axentro.site/links.html)
✉️ axentroofficial@gmail.com

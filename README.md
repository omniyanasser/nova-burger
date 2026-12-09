# NOVA BURGER 🍔

موقع مطعم نوفا برجر: «اعمل البرجر بإيدك» + المنيو كامل + الطلب على واتساب + لوحة تحكم للأدمن.

مبني بـ Next.js 16 (App Router) و React 19.

## التشغيل على الجهاز

```bash
npm install
npm run dev
```

افتح http://localhost:3000

لوحة التحكم على الجهاز: http://localhost:3000/admin777 (المفتاح في `.env.local`). على الجهاز التعديلات بتتحفظ في ملفات المشروع على طول.

## الرفع على Vercel

1. Import المشروع ده من GitHub في Vercel.
2. في **Settings → Environment Variables** حط:

| الاسم | القيمة |
|---|---|
| `ADMIN_KEY` | اللينك السري لصفحة الأدمن، مثلاً `nova-panel-8k3x9q` ← `your-site.com/nova-panel-8k3x9q` |
| `GITHUB_TOKEN` | كود GitHub (شوف تحت) |
| `GITHUB_REPO` | `omniyanasser/nova-burger` |
| `GITHUB_BRANCH` | `main` |
| `NEXT_PUBLIC_SITE_URL` | دومين الموقع، مثلاً `https://nova-burger.vercel.app` (عشان معاينة اللينك على واتساب) |

3. اعمل **Redeploy** بعد ما تحط المتغيرات.

### كود GitHub

افتح [اللينك ده](https://github.com/settings/personal-access-tokens/new?name=NOVA+Burger+admin&description=Menu+editor&contents=write&expires_in=none):

- **Repository access:** Only select repositories ← `nova-burger`
- **Permissions → Contents:** Read and write
- **Expiration:** No expiration

## إزاي لوحة التحكم شغالة

- الأدمن يفتح `your-site.com/<ADMIN_KEY>` ويعدّل الأصناف والصور والأسعار والأقسام وبيانات المطعم، وبعدين يدوس **نشر التعديلات**.
- التعديلات بتتسجل في `src/data/menu.json` (والصور في `public/menu/uploads/`) كـ commit على GitHub، و Vercel بيحدّث الموقع لوحده خلال دقيقة أو اتنين.
- كود GitHub موجود على Vercel بس، ومش بيوصل للمتصفح أبداً.
- أي حد معاه اللينك السري يقدر يعدّل، فخليه طويل. لو اتسرّب: غيّر `ADMIN_KEY` واعمل Redeploy.

> لو هتعدّل في الكود بنفسك بعد ما الأدمن عدّل في المنيو، اعمل `git pull` الأول.

## أماكن مهمة

| الملف | فيه إيه |
|---|---|
| `src/data/menu.json` | كل بيانات المنيو (بتتعدّل من لوحة التحكم) |
| `src/config.ts` | شكل طبقات «اعمل البرجر بإيدك» |
| `src/app/globals.css` | التصميم |
| `src/app/[key]/` + `src/app/api/admin/` | لوحة التحكم |
| `public/og.jpg` | صورة معاينة اللينك على واتساب |

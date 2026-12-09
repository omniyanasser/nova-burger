import type { Metadata, Viewport } from "next";
import { Cairo, DM_Mono, Lalezar } from "next/font/google";
import "./globals.css";

const sans = Cairo({ subsets: ["arabic", "latin"], variable: "--font-sans", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });
const display = Lalezar({ subsets: ["arabic", "latin"], weight: "400", variable: "--font-display", display: "swap" });

/* The public address of the site. WhatsApp, Facebook etc. need full links
   (https://…) to show the preview card, so set NEXT_PUBLIC_SITE_URL to your
   domain when you publish the site (see .env.example). On Vercel it is
   picked up automatically. */
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const TITLE = "مطعم نوفا برجر | NOVA BURGER";
const DESCRIPTION = "سماش برجر وفرايد تشكن فريش. اعمل البرجر بإيدك طبقة طبقة أو اختار من المنيو، واطلب أونلاين على واتساب في ثواني.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "NOVA BURGER",
  keywords: ["نوفا برجر", "NOVA BURGER", "سماش برجر", "فرايد تشكن", "برجر", "منيو", "اطلب أونلاين", "مطعم برجر"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    url: "/",
    siteName: "NOVA BURGER - مطعم نوفا برجر",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/og.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "مطعم نوفا برجر - سماش برجر وفرايد تشكن" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.jpg"],
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: true },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${sans.variable} ${mono.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}

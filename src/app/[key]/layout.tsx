import type { Metadata } from "next";
import "./admin.css";

/* Only the secret admin link renders anything here (see page.tsx);
   every other path is a normal 404. Never indexed by search engines. */
export const metadata: Metadata = {
  title: "لوحة التحكم | NOVA BURGER",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  openGraph: null,
  twitter: null,
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import { notFound } from "next/navigation";
import { AdminApp } from "../../components/admin/admin-app";
import { isAdminKey } from "../../lib/admin-server";

/* your-site.com/<ADMIN_KEY> is the admin page. Anyone with that link is
   the admin, so keep it long and private. Any other path → 404. */
export const dynamic = "force-dynamic";

export default async function SecretAdminPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isAdminKey(decodeURIComponent(key))) notFound();
  return <AdminApp adminKey={decodeURIComponent(key)} />;
}

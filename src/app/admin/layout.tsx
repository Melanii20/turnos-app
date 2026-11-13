import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/page-guards";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel Aurea" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageRole("STAFF", "/admin");

  return (
    <div className="bg-cream-100 min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <AdminSidebar user={user} />
      <div className="min-w-0">
        <main className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8 sm:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}

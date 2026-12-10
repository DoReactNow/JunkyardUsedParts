import type { Metadata } from "next";

// Nothing under /admin is indexable. Each page also checks the session (requireAdmin).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import { LoginForm } from "./login-form";
import { configuredStaff } from "@/lib/leads";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <LoginForm staff={configuredStaff()} next={next ?? "/admin"} />;
}

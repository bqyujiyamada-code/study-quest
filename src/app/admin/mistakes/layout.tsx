import { requirePage } from "@/lib/auth";

export default async function LockedLayout({ children }: { children: React.ReactNode }) {
  await requirePage("parent");
  return children;
}

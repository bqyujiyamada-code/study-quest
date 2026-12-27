import Link from "next/link";
import { styles } from "@/app/mistakes/styles";
import { toUnlockTarget } from "@/lib/auth";
import { UnlockForm } from "./UnlockForm";

export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const to = toUnlockTarget((await searchParams).to);
  return (
    <div style={styles.page}>
      <Link href="/" style={styles.back}>← トップへ</Link>
      <h1 style={styles.h1}>{to === "parent" ? "🔑 お父さんの確認" : "🔑 過去問・間違いノート"}</h1>
      <UnlockForm to={to} />
    </div>
  );
}

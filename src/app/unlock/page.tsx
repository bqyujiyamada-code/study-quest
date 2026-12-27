import Link from "next/link";
import { styles } from "@/app/mistakes/styles";
import { UnlockForm } from "./UnlockForm";

export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const parent = (await searchParams).to === "parent";
  return (
    <div style={styles.page}>
      <Link href="/" style={styles.back}>← トップへ</Link>
      <h1 style={styles.h1}>{parent ? "🔑 お父さんの確認" : "🔑 過去問・間違いノート"}</h1>
      <UnlockForm parent={parent} />
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addToNotebook } from "@/app/actions/exams";
import { KindPicker } from "@/app/mistakes/KindPicker";
import { styles } from "@/app/mistakes/styles";
import type { MistakeKind } from "@/lib/mistakes";

type Props = { tryId: string; questionId: string; card?: { cardId: string; kind?: MistakeKind } };

// まちがえた問題の下に出す。ノートにまだ入っていなければ（前に解いた分など）、ボタンで入れる
export function NotebookLink({ tryId, questionId, card }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const add = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await addToNotebook(tryId, questionId);
      if (res.success) router.refresh();
      else setError(res.error);
    } catch {
      setError("通信に失敗しちゃった。もう一度押してね。");
    }
    setBusy(false);
  };
  if (card) {
    return (
      <>
        <KindPicker cardId={card.cardId} kind={card.kind} />
        <p style={{ margin: "8px 0", fontSize: "0.88rem" }}><Link href={`/mistakes/${card.cardId}`} style={{ color: "#1d4ed8" }}>📒 間違いノートに入っているよ</Link></p>
      </>
    );
  }
  return (
    <div style={{ margin: "8px 0" }}>
      <button type="button" disabled={busy} onClick={add} style={styles.chip}>📒 間違いノートに入れる</button>
      {error && <p role="alert" style={{ color: "#b91c1c", margin: "6px 0 0", fontSize: "0.85rem" }}>{error}</p>}
    </div>
  );
}

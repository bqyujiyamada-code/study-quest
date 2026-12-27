"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { judgeAnswer } from "@/app/actions/exams";
import { styles } from "@/app/mistakes/styles";

// 説明の問題だけ、お父さんが解答例と見比べて正解かどうかを決める
export function JudgeAnswer({ tryId, questionId, decided, answer, check }: { tryId: string; questionId: string; decided?: boolean; answer: string; check: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const judge = async (ok: boolean) => {
    setBusy(true);
    setError("");
    try {
      const res = await judgeAnswer(tryId, questionId, ok);
      if (res.success) router.refresh();
      else setError(res.error);
    } catch {
      setError("通信に失敗しました。もう一度押してください。");
    }
    setBusy(false);
  };
  return (
    <div style={{ margin: "10px 0", padding: 12, borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", fontSize: "0.9rem", lineHeight: 1.7 }}>
      <b>🔑 お父さん用: この説明は正しいですか？</b>
      <div style={{ marginTop: 6 }}>解答例: {answer}</div>
      {check.length > 0 && <ul style={{ margin: "6px 0", paddingLeft: 20, listStyle: "disc" }}>{check.map((c) => <li key={c}>{c}</li>)}</ul>}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button type="button" disabled={busy} aria-pressed={decided === true} onClick={() => judge(true)} style={{ ...styles.chip, ...(decided === true ? { ...styles.chipOn, background: "#15803d" } : {}) }}>⭕ 正解にする</button>
        <button type="button" disabled={busy} aria-pressed={decided === false} onClick={() => judge(false)} style={{ ...styles.chip, ...(decided === false ? { ...styles.chipOn, background: "#b91c1c" } : {}) }}>❌ 不正解にする</button>
      </div>
      {error && <p role="alert" style={{ color: "#b91c1c", margin: "6px 0 0" }}>{error}</p>}
    </div>
  );
}

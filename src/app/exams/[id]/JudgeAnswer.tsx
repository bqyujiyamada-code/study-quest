"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { judgeAnswer } from "@/app/actions/exams";
import { styles } from "@/app/mistakes/styles";

// 説明の問題だけ、お父さんが解答例と見比べて点を決める
export function JudgeAnswer({ tryId, questionId, levels, decided, answer, check }: { tryId: string; questionId: string; levels: number[]; decided?: number; answer: string; check: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const judge = async (points: number) => {
    setBusy(true);
    setError("");
    try {
      const res = await judgeAnswer(tryId, questionId, points);
      if (res.success) router.refresh();
      else setError(res.error);
    } catch {
      setError("通信に失敗しました。もう一度押してください。");
    }
    setBusy(false);
  };
  return (
    <div style={{ margin: "10px 0", padding: 12, borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", fontSize: "0.9rem", lineHeight: 1.7 }}>
      <b>🔑 お父さん用: この説明は何点ですか？</b>
      <div style={{ marginTop: 6 }}>解答例: {answer}</div>
      {check.length > 0 && <ul style={{ margin: "6px 0", paddingLeft: 20, listStyle: "disc" }}>{check.map((c) => <li key={c}>{c}</li>)}</ul>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        {levels.map((p, i) => (
          <button key={p} type="button" disabled={busy} aria-pressed={decided === p} onClick={() => judge(p)}
            style={{ ...styles.chip, ...(decided === p ? { ...styles.chipOn, background: i === 0 ? "#15803d" : p === 0 ? "#b91c1c" : "#b45309" } : {}) }}>
            {i === 0 ? `⭕ 正解（${p}点）` : p === 0 ? "❌ 不正解（0点）" : `🔺 ${p}点`}
          </button>
        ))}
      </div>
      {error && <p role="alert" style={{ color: "#b91c1c", margin: "6px 0 0" }}>{error}</p>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmEssay, regradeEssay } from "@/app/actions/exams";
import { essayPoints, type EssayAi, type EssayGrade, type EssaySpec, type Typo } from "@/lib/exams";
import { styles } from "@/app/mistakes/styles";

type Props = {
  examId: string;
  tryId: string;
  questions: { id: string; title: string; essay: EssaySpec }[];
  ai?: Record<string, EssayAi>;
  aiError?: string;
  grades?: Record<string, EssayGrade>;
  notebook: string[]; // 間違いノートに入れてある問題
};

export function GradeForm({ examId, tryId, questions, ai, aiError, grades, notebook }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  // 前に決めた点があればそれを、なければ AI の仮の点を選んでおく。
  // 字数だけは AI が数えまちがえやすいので、選ばずに空けておく
  const [picked, setPicked] = useState<Record<string, Record<string, number | undefined>>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, Object.fromEntries(q.essay.rubric.map((r) => [
      r.key, grades?.[q.id]?.points[r.key] ?? (r.key === "length" ? undefined : ai?.[q.id]?.items[r.key]?.points ?? undefined),
    ]))])));
  const [comments, setComments] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, grades?.[q.id]?.comment ?? ai?.[q.id]?.comment ?? ""])));

  // 字の直しは、AI の読みまちがいを娘の誤字にしないよう、お父さんが印をつけたものだけを出す
  const typosOf = (id: string): Typo[] => {
    const saved = grades?.[id]?.typos ?? [];
    return [...saved, ...(ai?.[id]?.typos ?? []).filter((t) => !saved.some((s) => s.wrong === t.wrong && s.right === t.right))];
  };
  const [kept, setKept] = useState<Record<string, boolean[]>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, typosOf(q.id).map((_, i) => i < (grades?.[q.id]?.typos?.length ?? 0))])));

  const [noted, setNoted] = useState(notebook);

  const all = questions.flatMap((q) => q.essay.rubric.map((r) => picked[q.id][r.key]));
  const left = all.filter((p) => p === undefined).length;
  const total = questions.reduce((n, q) => n + essayPoints(q.essay, picked[q.id]), 0);

  const run = async (label: string, work: () => Promise<{ success: true } | { success: false; error: string }>, done: () => void) => {
    setBusy(label);
    setError("");
    try {
      const res = await work();
      if (res.success) done();
      else setError(res.error);
    } catch {
      setError("通信に失敗しました。もう一度押してください。");
    }
    setBusy("");
  };

  const regrade = () => run("AIが読み直しています（1分ほど）...", () => regradeEssay(tryId), () => router.refresh());
  const save = () =>
    run("保存しています...", () => confirmEssay(tryId, Object.fromEntries(questions.map((q) => [q.id, { points: picked[q.id] as Record<string, number>, comment: comments[q.id], typos: typosOf(q.id).filter((_, i) => kept[q.id][i]) }])), noted), () => {
      router.push(`/exams/${examId}/result/${tryId}`);
      router.refresh();
    });

  return (
    <div>
      {!ai && (
        <div style={styles.status}>
          {aiError ?? "AIが仮の採点をしています。1分ほどしたら、下のボタンで読みこみ直してください。"}
          {!aiError && <button type="button" onClick={() => router.refresh()} style={{ ...styles.chip, display: "block", margin: "10px auto 0" }}>読みこみ直す</button>}
        </div>
      )}
      <p style={{ fontSize: "0.88rem", color: "#475569" }}>点はAIの仮のものです。写真の答案と見比べて直してください。字数は、解答用紙のマスの印（75字・150字など）を見て選んでください。</p>
      {questions.map((q) => {
        const a = ai?.[q.id];
        return (
          <section key={q.id} style={{ ...styles.card, marginBottom: 14 }}>
            <h2 style={{ margin: "0 0 6px", fontSize: "1.05rem" }}>大問{q.id} {q.title}</h2>
            {a && (
              <div style={{ padding: 10, borderRadius: 8, background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "0.92rem", lineHeight: 1.7 }}>
                <div style={{ fontSize: "0.8rem", color: "#475569" }}>AIが読み取った答案（■は読めなかった字）</div>
                {q.essay.word && <div>{q.essay.word}: {a.word || "（なし）"}</div>}
                <div style={{ whiteSpace: "pre-wrap" }}>{a.text || "（読み取れませんでした）"}</div>
              </div>
            )}
            {q.essay.rubric.map((r) => (
              <fieldset key={r.key} style={{ border: "none", margin: "14px 0 0", padding: 0 }}>
                <legend style={{ fontWeight: "bold", fontSize: "0.95rem", padding: 0 }}>{r.label}</legend>
                {a?.items[r.key]?.reason && <p style={{ margin: "4px 0 6px", fontSize: "0.85rem", color: "#4338ca" }}>AI: {a.items[r.key].reason}</p>}
                {r.levels.map((l) => (
                  <label key={l.points} style={{ display: "flex", gap: 8, padding: "6px 0", fontSize: "0.88rem", cursor: "pointer" }}>
                    <input type="radio" name={`${q.id}-${r.key}`} checked={picked[q.id][r.key] === l.points}
                      onChange={() => setPicked({ ...picked, [q.id]: { ...picked[q.id], [r.key]: l.points } })} />
                    <span>{!(q.essay.gate && r.key === "length") && <b>{l.points}点 </b>}{l.text}</span>
                  </label>
                ))}
              </fieldset>
            ))}
            {a && (
              <fieldset style={{ border: "none", margin: "14px 0 0", padding: 0 }}>
                <legend style={{ fontWeight: "bold", fontSize: "0.95rem", padding: 0 }}>字の直し（点は引きません）</legend>
                <p style={{ margin: "4px 0 6px", fontSize: "0.85rem", color: "#475569" }}>
                  {typosOf(q.id).length ? "写真と見比べて、本当にまちがっているものに印をつけてください。印をつけたものだけ、娘さんの画面に出ます。" : "AIは見つけませんでした。見のがしもあるので、写真も見てください。"}
                </p>
                {typosOf(q.id).map((t, i) => (
                  <label key={i} style={{ display: "flex", gap: 8, padding: "6px 0", fontSize: "0.88rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={kept[q.id][i]} onChange={(e) => setKept({ ...kept, [q.id]: kept[q.id].map((k, n) => (n === i ? e.target.checked : k)) })} />
                    <span>{t.wrong} → <b>{t.right}</b>{t.note && <span style={{ color: "#475569" }}>（{t.note}）</span>}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <label htmlFor={`comment-${q.id}`} style={{ ...styles.label, marginTop: 14 }}>娘さんへのひとこと</label>
            <textarea id={`comment-${q.id}`} rows={4} value={comments[q.id]} onChange={(e) => setComments({ ...comments, [q.id]: e.target.value })} style={styles.input} />
            <label style={{ display: "flex", gap: 8, padding: "12px 0 0", fontSize: "0.92rem", cursor: "pointer" }}>
              <input type="checkbox" checked={noted.includes(q.id)} onChange={(e) => setNoted(e.target.checked ? [...noted, q.id] : noted.filter((id) => id !== q.id))} />
              <span>📒 <b>間違いノートに入れる</b>（もう一度書いてほしい問題だけ）</span>
            </label>
          </section>
        );
      })}
      <p style={{ textAlign: "center", fontWeight: "bold" }}>合計 {total}点{left > 0 && `（あと${left}項目）`}</p>
      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {busy && <div style={{ ...styles.status, marginBottom: 12 }}>{busy}</div>}
      <button type="button" disabled={!!busy || left > 0} onClick={save}
        style={{ ...styles.primary, ...(left > 0 ? { background: "#cbd5e1", color: "#475569", cursor: "default" } : { background: "#15803d" }) }}>この点で決める（娘さんの画面に出す）</button>
      <button type="button" disabled={!!busy} onClick={regrade} style={{ ...styles.chip, display: "block", margin: "12px auto 0" }}>AIの仮の採点をやり直す</button>
    </div>
  );
}

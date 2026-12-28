"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getMistake, getMistakeQuestion, recordAttempt } from "@/app/actions/mistakes";
import { GRADUATE_STREAK, getMistakeKindLabel, getMistakeSubjectLabel, isEssaySubject, type Mistake } from "@/lib/mistakes";
import type { ExamQuestion } from "@/lib/exams";
import { KNOWLEDGE_USER_ID } from "@/lib/user";
import { styles } from "../styles";
import { patternOf } from "@/lib/patterns";
import { PatternQuiz } from "@/app/exams/PatternQuiz";
import { ExplanationView } from "../ExplanationView";
import { KindPicker } from "../KindPicker";
import { QuestionExplanation } from "@/app/exams/[id]/QuestionExplanation";

function Photos({ title, urls }: { title: string; urls: string[] }) {
  if (urls.length === 0) return null;
  return (
    <>
      <h2 style={styles.section}>{title}</h2>
      {urls.map((u) => (
        <a key={u} href={u} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u} alt={title} style={styles.photo} />
        </a>
      ))}
    </>
  );
}

// 過去問から入ったカードの解説。答えを見るときに初めて読みこむ
function ExamExplanation({ m }: { m: Mistake }) {
  const [data, setData] = useState<{ q: ExamQuestion; pageImages: string[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getMistakeQuestion(m.cardId).then((res) => {
      if (res.success && res.data) setData(res.data);
      else setError(res.success ? "解説が見つかりませんでした。" : res.error);
    });
  }, [m.cardId]);
  const lastTry = m.attempts.findLast((a) => a.tryId)?.tryId ?? m.exam!.tryId;
  return (
    <>
      <h2 style={styles.section}>解説</h2>
      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {!data && !error && <p style={{ color: "#64748b" }}>読み込み中...</p>}
      {data && <QuestionExplanation examId={m.exam!.examId} q={data.q} pageImages={data.pageImages} />}
      <p style={{ fontSize: "0.88rem" }}><Link href={`/exams/${m.exam!.examId}/result/${lastTry}`} style={{ color: "#1d4ed8" }}>前に書いた答えと点を見る</Link></p>
    </>
  );
}

export default function MistakeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [m, setM] = useState<Mistake | null>(null);
  const [error, setError] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justRecorded, setJustRecorded] = useState<boolean | null>(null);

  useEffect(() => {
    getMistake(KNOWLEDGE_USER_ID, id).then((res) => {
      if (res.success && res.data) setM(res.data);
      else setError(res.success ? "見つかりませんでした。" : res.error);
    });
  }, [id]);

  const record = async (solved: boolean) => {
    if (!m) return;
    setSaving(true);
    const res = await recordAttempt(KNOWLEDGE_USER_ID, m.cardId, solved);
    setSaving(false);
    if (!res.success || !res.data) {
      alert(res.success ? "記録に失敗しちゃった。" : res.error);
      return;
    }
    setM(res.data);
    setJustRecorded(solved);
    setRevealed(true);
  };

  if (error) return <div style={styles.page}><Link href="/mistakes" style={styles.back}>← 間違いノートへ</Link><p>{error}</p></div>;
  if (!m) return <div style={styles.page}><p style={{ textAlign: "center", color: "#64748b" }}>読み込み中...</p></div>;

  const pattern = patternOf(m.exam?.examId, m.exam?.questionId);
  const solvedStreak = (() => {
    let n = 0;
    for (let i = m.attempts.length - 1; i >= 0 && m.attempts[i].solved; i--) n++;
    return n;
  })();

  return (
    <div style={styles.page}>
      <Link href="/mistakes" style={styles.back}>← 間違いノートへ</Link>
      <div style={{ fontSize: "0.85rem", color: "#64748b" }}>
        {getMistakeSubjectLabel(m.subject)}・{m.school} {m.year}
      </div>
      <h1 style={{ ...styles.h1, textAlign: "left", margin: "4px 0 6px" }}>{m.question}</h1>
      {m.exam ? !isEssaySubject(m.subject) && <KindPicker cardId={m.cardId} kind={m.kind} /> : (
        <div style={{ fontSize: "0.85rem", marginBottom: 4 }}>
          前に間違えたわけ: {getMistakeKindLabel(m.kind)}
        </div>
      )}
      <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
        解き直し {m.attempts.length}回{m.attempts.length > 0 && `（⭕${m.attempts.filter((a) => a.solved).length} ❌${m.attempts.filter((a) => !a.solved).length}）`}
        {m.graduated ? "・🎓 卒業！" : `・あと${GRADUATE_STREAK - solvedStreak}回続けて解けたら卒業`}
      </div>

      <Photos title="問題" urls={m.problemImages} />

      {!revealed && (
        <div style={{ marginTop: 16 }}>
          {pattern && <PatternQuiz pattern={pattern} />}
          <p style={{ fontSize: "0.9rem", textAlign: "center" }}>{isEssaySubject(m.subject) ? "ノートにもう一度書いてみよう。前よりよく書けたかな？" : "ノートにもう一度解いてみよう。解けたかな？"}</p>
          <div style={{ display: "flex", gap: 10 }}>
            <button disabled={saving} onClick={() => record(true)} style={{ ...styles.primary, background: "#16a34a" }}>⭕ 解けた</button>
            <button disabled={saving} onClick={() => record(false)} style={{ ...styles.primary, background: "#dc2626" }}>❌ まだ</button>
          </div>
          <button onClick={() => setRevealed(true)} style={{ ...styles.chip, display: "block", margin: "12px auto 0" }}>
            記録しないで答えを見る
          </button>
        </div>
      )}

      {revealed && (
        <>
          {justRecorded !== null && (
            <div style={{ ...styles.status, background: justRecorded ? "#f0fdf4" : "#fef2f2", borderColor: justRecorded ? "#bbf7d0" : "#fecaca", color: justRecorded ? "#15803d" : "#b91c1c" }}>
              {m.graduated ? "🎓 卒業おめでとう！もうこの問題はばっちりだね" : justRecorded ? "⭕ 記録したよ！その調子" : "❌ 記録したよ。説明を読んで、またチャレンジしよう"}
            </div>
          )}

          {m.memo && (
            <>
              <h2 style={styles.section}>そのときのひとこと</h2>
              <p style={{ margin: 0 }}>{m.memo}</p>
            </>
          )}
          <Photos title="自分の答え" urls={m.myAnswerImages} />
          <Photos title="正解・解説" urls={m.answerKeyImages} />

          {!m.exam && <h2 style={styles.section}>AI先生の説明</h2>}
          {m.exam ? <ExamExplanation m={m} /> : m.reviewStatus === "approved" && m.explanation ? (
            <ExplanationView e={m.explanation} essay={isEssaySubject(m.subject)} />
          ) : (
            <p style={{ color: "#64748b", fontSize: "0.9rem" }}>🔍 お父さんが確認中。もう少し待っててね。</p>
          )}
        </>
      )}
    </div>
  );
}

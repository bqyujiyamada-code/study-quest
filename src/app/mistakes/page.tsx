"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getMistakes } from "@/app/actions/mistakes";
import { MISTAKE_KINDS, MISTAKE_SUBJECTS, getMistakeKindLabel, getMistakeSubjectLabel, isEssaySubject, reviewRank, type Mistake, type MistakeSubject } from "@/lib/mistakes";
import { PATTERNS, patternOf, type PatternId } from "@/lib/patterns";
import { KNOWLEDGE_USER_ID } from "@/lib/user";
import { styles } from "./styles";

function lastResultLabel(m: Mistake) {
  const last = m.attempts[m.attempts.length - 1];
  if (!last) return { text: "まだ解き直していない", color: "#64748b" };
  return last.solved ? { text: "前回 ⭕ 解けた", color: "#16a34a" } : { text: "前回 ❌ まだ", color: "#dc2626" };
}

function MistakeCard({ m }: { m: Mistake }) {
  const result = lastResultLabel(m);
  const phrase = m.exam?.phrase ?? m.explanation?.phrase;
  return (
    <Link href={`/mistakes/${m.cardId}`} style={styles.card}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: "0.8rem", color: "#64748b" }}>
        <span>{getMistakeSubjectLabel(m.subject)}・{m.school} {m.year}</span>
        <span style={{ color: result.color, fontWeight: "bold" }}>{m.graduated ? "🎓 卒業" : result.text}</span>
      </div>
      <div style={{ fontWeight: "bold", fontSize: "1.05rem", margin: "6px 0 4px" }}>{m.question}</div>
      {(m.kind || !isEssaySubject(m.subject)) && <div style={{ fontSize: "0.82rem" }}>{getMistakeKindLabel(m.kind) || "❔ 間違いの種類をえらぼう"}</div>}
      {m.reviewStatus === "approved" && phrase && (
        <div style={{ marginTop: 6, fontSize: "0.85rem", color: "#4338ca" }}>🎵 {phrase}</div>
      )}
    </Link>
  );
}

const patternIdOf = (m: Mistake) => patternOf(m.exam?.examId, m.exam?.questionId)?.id;

export default function MistakesPage() {
  const [items, setItems] = useState<Mistake[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [subject, setSubject] = useState<MistakeSubject | "all">("all");
  const [school, setSchool] = useState("all");
  const [pattern, setPattern] = useState<PatternId | null>(null);
  const [showGraduated, setShowGraduated] = useState(false);

  useEffect(() => {
    getMistakes(KNOWLEDGE_USER_ID).then((res) => {
      if (res.success) setItems(res.data ?? []);
      else setError(res.error);
      setLoading(false);
    });
  }, []);

  const schools = useMemo(() => [...new Set(items.map((m) => m.school))], [items]);

  const filtered = items.filter(
    (m) => (subject === "all" || m.subject === subject) && (school === "all" || m.school === school),
  );
  const patternCounts = PATTERNS.map((p) => ({ ...p, count: filtered.filter((m) => patternIdOf(m) === p.id).length })).filter((p) => p.count > 0);
  // 教科や学校を変えて、選んだ型の問題がなくなったら、しぼりこみをやめる
  const picked = patternCounts.find((p) => p.id === pattern);
  const shown = picked ? filtered.filter((m) => patternIdOf(m) === picked.id) : filtered;
  const active = shown
    .filter((m) => !m.graduated)
    .sort((a, b) => reviewRank(a) - reviewRank(b) || b.createdAt.localeCompare(a.createdAt) || a.cardId.localeCompare(b.cardId));
  const graduated = shown.filter((m) => m.graduated);

  const kindCounts = MISTAKE_KINDS.map((k) => ({ ...k, count: filtered.filter((m) => m.kind === k.id).length }));
  const maxCount = Math.max(1, ...kindCounts.map((k) => k.count));

  return (
    <div style={styles.page}>
      <Link href="/" style={styles.back}>← トップへ</Link>
      <h1 style={styles.h1}>📒 過去問の間違いノート</h1>

      <Link href="/mistakes/new" style={{ ...styles.primary, display: "block", textAlign: "center", textDecoration: "none", boxSizing: "border-box" }}>
        ＋ 間違いを残す
      </Link>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 16 }}>
        {[{ id: "all", label: "ぜんぶ", emoji: "" }, ...MISTAKE_SUBJECTS].map((s) => (
          <button key={s.id} onClick={() => setSubject(s.id as MistakeSubject | "all")} style={{ ...styles.chip, ...(subject === s.id ? styles.chipOn : {}) }}>
            {s.emoji} {s.label}
          </button>
        ))}
      </div>
      {schools.length > 1 && (
        <select value={school} onChange={(e) => setSchool(e.target.value)} style={{ ...styles.input, marginTop: 8 }}>
          <option value="all">すべての学校</option>
          {schools.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      )}

      {loading && <p style={{ textAlign: "center", color: "#64748b" }}>読み込み中...</p>}
      {error && <p style={{ color: "#dc2626" }}>{error}</p>}

      {!loading && filtered.length > 0 && (
        <>
          <h2 style={styles.section}>間違いの種類</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {kindCounts.map((k) => (
              <div key={k.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
                <span style={{ width: 170, flexShrink: 0 }}>{k.emoji} {k.label}</span>
                <div style={{ flex: 1, background: "#f1f5f9", borderRadius: 4, height: 12 }}>
                  <div style={{ width: `${(k.count / maxCount) * 100}%`, background: "#60a5fa", height: 12, borderRadius: 4 }} />
                </div>
                <span style={{ width: 24, textAlign: "right" }}>{k.count}</span>
              </div>
            ))}
          </div>
          {patternCounts.length > 0 && (
            <>
              <h2 style={styles.section}>過去問の型（押すと、その型だけになるよ）</h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {patternCounts.map((p) => (
                  <button key={p.id} aria-pressed={picked?.id === p.id} onClick={() => setPattern(picked?.id === p.id ? null : p.id)}
                    style={{ ...styles.chip, color: "#1e293b", ...(picked?.id === p.id ? styles.chipOn : {}) }}>{p.mark} {p.label} {p.count}問</button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {!loading && (
        <>
          <h2 style={styles.section}>解き直す問題{picked && `・${picked.label}`}（{active.length}）</h2>
          {active.length === 0 && <p style={{ color: "#64748b", fontSize: "0.9rem" }}>いまは解き直す問題はないよ。</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {active.map((m) => <MistakeCard key={m.cardId} m={m} />)}
          </div>

          {graduated.length > 0 && (
            <>
              <button onClick={() => setShowGraduated(!showGraduated)} style={{ ...styles.chip, marginTop: 20 }}>
                🎓 卒業した問題（{graduated.length}）{showGraduated ? "▲" : "▼"}
              </button>
              {showGraduated && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10, opacity: 0.75 }}>
                  {graduated.map((m) => <MistakeCard key={m.cardId} m={m} />)}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

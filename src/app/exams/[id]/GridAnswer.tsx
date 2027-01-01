"use client";

import { useState } from "react";
import { LINE_SHAPES, cellTokens, lineTokens, showAnswer, type ExamField } from "@/lib/exams";
import { styles } from "@/app/mistakes/styles";

type GridField = Extract<ExamField, { type: "cells" | "lines" }>;

const END: Record<string, string> = { U: "20 0", D: "20 40", L: "0 20", R: "40 20" };

function LineIcon({ shape }: { shape: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden style={{ display: "block", width: "100%", height: "100%" }}>
      <path d={`M${END[shape[0]]}L20 20L${END[shape[1]]}`} fill="none" stroke="#c2410c" strokeWidth={5} strokeLinejoin="round" />
    </svg>
  );
}

// マスの図。onTap があれば押せる（問題にはじめから書いてあるマスは押せない）
export function GridView({ field, value, name, onTap }: { field: GridField; value: string; name: string; onTap?: (cell: string) => void }) {
  const marks = field.type === "cells" ? Object.fromEntries(cellTokens(value).map((c) => [c, field.mark])) : lineTokens(value);
  const count = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  const cols = count(field.size);
  const rows = count(field.type === "cells" ? field.rows ?? field.size : field.size);
  const side = onTap ? 48 : 30;
  return (
    <div role="group" aria-label={name} style={{ display: "inline-grid", gridTemplateColumns: `repeat(${field.size}, ${side}px)`, border: "1px solid #475569", background: "#fff" }}>
      {rows.flatMap((r) => cols.map((c) => {
        const cell = `${r}${c}`;
        const given = field.fixed[cell];
        const mark = marks[cell];
        const box = { width: side, height: side, padding: 0, border: "1px solid #94a3b8", borderRadius: 0, boxSizing: "border-box" as const, display: "flex", alignItems: "center", justifyContent: "center", fontSize: side * 0.45, fontWeight: "bold" as const };
        if (given || !onTap) {
          return (
            <div key={cell} style={{ ...box, background: given ? "#f1f5f9" : "#fff", color: given ? "#1e293b" : "#c2410c" }}>
              {given ?? (mark && (field.type === "lines" ? <LineIcon shape={mark} /> : mark))}
            </div>
          );
        }
        return (
          <button key={cell} type="button" onClick={() => onTap(cell)} aria-pressed={!!mark} aria-label={`${name} 上から${r}・左から${c}`}
            style={{ ...box, background: mark ? "#fff7ed" : "#fff", color: "#c2410c", cursor: "pointer", touchAction: "manipulation" }}>
            {mark && (field.type === "lines" ? <LineIcon shape={mark} /> : mark)}
          </button>
        );
      }))}
    </div>
  );
}

export function GridInput({ field, value, name, onChange }: { field: GridField; value: string; name: string; onChange: (v: string) => void }) {
  const [shape, setShape] = useState<string>(LINE_SHAPES[0].key);
  if (field.type === "cells") {
    const cells = cellTokens(value);
    return (
      <div>
        <p style={styles.hint}>マスを押すと「{field.mark}」が入るよ。もう一度押すと消えるよ。</p>
        <GridView field={field} value={value} name={name} onTap={(c) => onChange((cells.includes(c) ? cells.filter((x) => x !== c) : [...cells, c]).sort().join(" "))} />
      </div>
    );
  }
  const lines = lineTokens(value);
  const tap = (cell: string) => {
    const next = { ...lines };
    if (next[cell] === shape) delete next[cell];
    else next[cell] = shape;
    onChange(Object.keys(next).sort().map((c) => `${c}:${next[c]}`).join(" "));
  };
  return (
    <div>
      <p style={styles.hint}>線の形をえらんでから、マスを押してね。同じ形でもう一度押すと消えるよ。</p>
      <div role="group" aria-label="線の形" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        {LINE_SHAPES.map((s) => (
          <button key={s.key} type="button" aria-pressed={shape === s.key} aria-label={s.label} onClick={() => setShape(s.key)}
            style={{ width: 44, height: 44, padding: 4, borderRadius: 8, cursor: "pointer", background: shape === s.key ? "#dbeafe" : "#fff", border: shape === s.key ? "3px solid #2563eb" : "1px solid #cbd5e1" }}>
            <LineIcon shape={s.key} />
          </button>
        ))}
      </div>
      <GridView field={field} value={value} name={name} onTap={tap} />
    </div>
  );
}

// 書いた答えの表示。マスの答えは図で、説明文は改行もそのまま出す
export function AnswerView({ field, value }: { field: ExamField; value: string | undefined }) {
  if (value && (field.type === "cells" || field.type === "lines")) return <GridView field={field} value={value} name={field.label || "書いた答え"} />;
  if (field.type === "text") return <div style={{ whiteSpace: "pre-wrap", padding: 8, borderRadius: 8, background: "#f8fafc", border: "1px solid #e2e8f0" }}>{field.label && `${field.label}: `}{value || "（空らん）"}</div>;
  return <>{showAnswer(field, value)}</>;
}

"use client";

import { useState } from "react";
import { PATTERNS, type Pattern, type PatternId } from "@/lib/patterns";
import { styles } from "@/app/mistakes/styles";
import { PatternTag } from "./PatternTag";

// 解く前に「何型？」を当てる。選ぶと、正しい型と最初の一手が出る（記録はしない）
export function PatternQuiz({ pattern }: { pattern: Pattern }) {
  const [picked, setPicked] = useState<PatternId | null>(null);
  const hit = picked === pattern.id;
  return (
    <div style={{ margin: "12px 0" }}>
      <div role="group" aria-label="何型か選ぶ">
        <div style={{ fontSize: "0.9rem", marginBottom: 6 }}>解く前に: これは何型？</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {PATTERNS.filter((p) => p.exam === pattern.exam).map((p) => (
            <button key={p.id} type="button" disabled={picked !== null} aria-pressed={picked === p.id} onClick={() => setPicked(p.id)}
              style={{ ...styles.chip, color: "#1e293b", ...(picked === p.id ? styles.chipOn : {}) }}>{p.mark} {p.label}</button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        {picked && (
          <>
            <p style={{ margin: "10px 0 6px", fontSize: "0.92rem" }}>
              {hit ? "⭕ そのとおり！" : "この問題は、下の型に入れているよ。型がちがっても、最初の一手が書ければだいじょうぶ。"}
            </p>
            <PatternTag pattern={pattern} />
          </>
        )}
      </div>
    </div>
  );
}

import type { MistakeExplanation } from "@/lib/mistakes";

const box = { padding: 14, borderRadius: 12, background: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: 10 } as const;
const head = { fontWeight: "bold", fontSize: "0.85rem", color: "#2563eb", marginBottom: 4 } as const;

export function ExplanationView({ e, essay = false }: { e: MistakeExplanation; essay?: boolean }) {
  return (
    <div>
      {e.phrase && (
        <div style={{ ...box, background: "#eef2ff", borderColor: "#c7d2fe", textAlign: "center", padding: "18px 14px" }}>
          <div style={{ ...head, color: "#4338ca" }}>🎵 覚えよう</div>
          <div style={{ fontSize: "1.25rem", fontWeight: "bold", letterSpacing: "0.05em", lineHeight: 1.6 }}>{e.phrase}</div>
        </div>
      )}
      <div style={box}>
        <div style={head}>どんな問題？</div>
        <div style={{ whiteSpace: "pre-wrap" }}>{e.problemSummary}</div>
      </div>
      <div style={box}>
        <div style={head}>{essay ? "よい答えの例" : "正しい答え"}</div>
        <div style={{ whiteSpace: "pre-wrap", fontWeight: essay ? "normal" : "bold" }}>{e.correctAnswer}</div>
      </div>
      <div style={box}>
        <div style={head}>{essay ? "足りなかったところ" : "どこで間違えた？"}</div>
        <div style={{ whiteSpace: "pre-wrap" }}>{e.cause}</div>
      </div>
      {essay && e.keyPoints && e.keyPoints.length > 0 && (
        <div style={box}>
          <div style={head}>⭐ ここが大事</div>
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            {e.keyPoints.map((k, i) => (
              <li key={i} style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: "bold" }}>{k.title}</div>
                <div style={{ whiteSpace: "pre-wrap", fontSize: "0.92rem" }}>{k.why}</div>
                {k.inExample && (
                  <div style={{ marginTop: 4, padding: "6px 10px", borderLeft: "3px solid #93c5fd", background: "#fff", fontSize: "0.88rem", color: "#334155" }}>
                    例では: {k.inExample}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      <div style={box}>
        <div style={head}>{essay ? "書き方の手順" : "正しい解き方"}</div>
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          {e.steps.map((s, i) => <li key={i} style={{ marginBottom: 6, whiteSpace: "pre-wrap" }}>{s}</li>)}
        </ol>
      </div>
      <div style={{ ...box, background: "#fef9c3", borderColor: "#fde047" }}>
        <div style={{ ...head, color: "#a16207" }}>💡 次に出たらこれ！</div>
        <div style={{ whiteSpace: "pre-wrap" }}>{e.point}</div>
      </div>
    </div>
  );
}

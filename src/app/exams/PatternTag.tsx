import type { Pattern } from "@/lib/patterns";

// 型の札。早見表と同じ「合図・最初の一手・気をつける」
export function PatternTag({ pattern }: { pattern: Pattern }) {
  return (
    <div style={{ margin: "8px 0", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.9rem", lineHeight: 1.6 }}>
      <b>{pattern.mark} {pattern.label}</b>
      <div style={{ color: "#475569" }}>合図: {pattern.sign}</div>
      <div style={{ margin: "4px 0", padding: "4px 8px", borderRadius: 6, background: "#fff1b8" }}>
        <b>最初の一手</b>
        {pattern.first.map((line) => <div key={line}>{line}</div>)}
      </div>
      <div style={{ color: "#475569" }}>気をつける: {pattern.care}</div>
    </div>
  );
}

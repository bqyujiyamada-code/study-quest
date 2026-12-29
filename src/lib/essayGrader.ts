// 作文の答案の写真を1ますずつ読み取り、採点の基準の項目ごとに仮の点をつける（最後の点はお父さんが決める）
import "server-only";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { asksUntaughtKanji } from "@/lib/kyoikuKanji";
import { cleanTypos, countChars, lengthPoints, type EssayAi, type Exam, type ExamQuestion } from "@/lib/exams";

export type SheetPhoto = { data: Buffer; mimeType: string };

// 無料枠の1日の回数を使い切ったとき。待ってもその日は使えない
export const isDailyLimit = (e: unknown) => /PerDay/.test(String((e as Error)?.message));

type Json = Record<string, Record<string, unknown>>;

async function askJson(prompt: string, photos: SheetPhoto[]): Promise<Json> {
  const model = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!).getGenerativeModel({
    model: "gemini-3-flash-preview",
    generationConfig: { responseMimeType: "application/json" },
  });
  const parts = [{ text: prompt }, ...photos.map((p) => ({ inlineData: { data: p.data.toString("base64"), mimeType: p.mimeType } }))];
  // 混み合い・一時的な失敗は少し待って、返事の形がこわれたときはすぐに、2回までやり直す
  for (let attempt = 0; ; attempt++) {
    try {
      const text = (await model.generateContent(parts)).response.text();
      return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1))?.answers ?? {};
    } catch (e) {
      if (e instanceof SyntaxError && attempt < 2) continue;
      if (isDailyLimit(e) || attempt >= 2 || !/503|429|overloaded|high demand|unavailable/i.test(String((e as Error)?.message))) throw e;
      await new Promise((r) => setTimeout(r, 20000 * (attempt + 1)));
    }
  }
}

// 写真から書き写すときの、ますのまとまりの名前（例: 1(1)、2(1)Aさん）
const sheetIds = (q: ExamQuestion) => (q.essay?.parts ?? [""]).map((part) => q.id + part);

// ますを1つの文につなぐ。印刷の◆と、まぎれこんだ半角のカンマは字ではないので除く
const cellsText = (a: Record<string, unknown>) =>
  (Array.isArray(a?.rows) ? a.rows : []).flat().map((c) => String(c ?? "")).join("").replace(/[\s◆,]/g, "");

// 採点と一緒に読ませると、AI が誤字を正しい字に直して写してしまう。
// そのため、意味を考えさせずに1ますずつ写すだけの読み取りを、先に別に行う
async function readSheets(questions: ExamQuestion[], photos: SheetPhoto[]) {
  const ids = questions.flatMap(sheetIds);
  const words = questions.filter((q) => q.essay?.word).map((q) => `- ますとは別に「${q.essay!.word}」のらんがある。そこに書いてある言葉や数字を、${sheetIds(q)[0]} の word に入れる。印刷された名前から丸で囲んで選ぶ形なら、丸で囲んだものだけを入れる\n`);
  const free = questions.filter((q) => q.essay?.free).flatMap(sheetIds);
  if (free.length) words.push(`- ${free.join("、")} は、ますのない広いらん。書いてある1行を rows の1行とし、同じように1字ずつ入れる\n`);
  for (const q of questions) if (q.essay?.sheet) words.push(`- ${sheetIds(q).join("、")} のらんの形: ${q.essay.sheet}\n`);
  for (const q of questions) if (q.essay?.lead) words.push(`- ${q.id} の1行目に印刷されている「${q.essay.lead}」は書き写さず、手書きの字から始める\n`);
  const prompt = `写真は、小学生が解答用紙のます（横書き、1行15ます）に手書きした答案です。文章として読まず、ますの中の字の形だけを、左上から1ますずつ書き写してください。
これは誤字を見つけるための作業です。答案には、まちがった漢字、ぬけた字、「は」と「わ」の取りちがえなどが入っていることがあります。正しい言葉に直して写すと、まちがいが見つからなくなります。
- 漢字は、部首と右側の形をよく見て、似た字と見分ける
- 空のますは "" にする。読めない字は "■" にする
- 大問の番号は左上の四角、(1)(2) は左のらんにある。問題の番号は ${ids.join("、")}
${words.join("")}- この写真にない問題は、出力に入れない
- 印刷された ◆ や字数の数字、学校名・受検番号・名前は書き写さない

出力はこのJSONだけ:
{"answers": {"問題の番号": {"word": "", "rows": [["1ます目", "2ます目", …15個], ["次の行", …]]}}}`;
  // 1枚ずつ読ませる。まとめて渡すより、誤字を直さずに写しやすい
  const found: Json = {};
  for (const raw of await Promise.all(photos.map((p) => askJson(prompt, [p])))) {
    for (const [key, value] of Object.entries(raw)) {
      const id = key.replace(/\s|^大問/g, "");
      if (!found[id] || cellsText(value).length > cellsText(found[id]).length) found[id] = value;
    }
  }
  return Object.fromEntries(
    ids.map((id) => {
      const a = found[id] ?? {};
      return [id, { text: cellsText(a), word: String(a.word ?? "") }];
    }),
  );
}

export async function gradeEssays(exam: Exam, photos: SheetPhoto[]): Promise<Record<string, EssayAi>> {
  const questions = exam.questions.filter((q) => q.essay);
  const read = await readSheets(questions, photos);
  const sheets = Object.fromEntries(
    questions.map((q) => {
      const lead = q.essay!.lead;
      const texts = sheetIds(q).map((id) => (lead && read[id].text.startsWith(lead) ? read[id].text.slice(lead.length) : read[id].text));
      const parts = q.essay!.parts;
      const text = parts && texts.some(Boolean) ? parts.map((part, i) => `${part}: ${texts[i] || "（なし）"}`).join("\n") : texts.join("");
      return [q.id, { text, word: read[sheetIds(q)[0]].word, counts: texts.map((t) => countChars(t, q.essay!.decimals)) }];
    }),
  );
  const spec = questions
    .map((q) => {
      const rubric = q.essay!.rubric
        .filter((r) => r.key !== "length")
        .map((r) => `- "${r.key}"（${r.label}）\n${r.levels.map((l) => `  - ${l.points}点: ${l.text}`).join("\n")}`)
        .join("\n");
      return `## 大問${q.id}「${q.title}」\n問い: ${q.summary}\n解答例（これと同じである必要はない）: ${q.answer}\n採点の基準:\n${rubric}\n${q.essay!.note ? `採点の注意: ${q.essay!.note}\n` : ""}${q.essay!.lead ? `答案の前に印刷されている書き出し: ${q.essay!.lead}\n` : ""}${q.essay!.word ? `${q.essay!.word}のらん: ${sheets[q.id].word || "（なし）"}\n` : ""}答案: ${sheets[q.id].text || "（なし）"}`;
    })
    .join("\n\n");
  const prompt = `あなたは公立中高一貫校の適性検査の作文を採点する、公平でていねいな先生です。
小学6年生が書いた、${exam.school} ${exam.year} ${exam.subject} の答案です。お父さんが最後の点を決めるための、仮の採点をしてください。

# 字の直し
- 答案は、手書きを1ますずつ書き写したもの。■は読めなかった字
- 答案を1字ずつ見直し、誤字（まちがった漢字・形のおかしい字・「は/わ」「を/お」など）、脱字、余分な字、送りがなのまちがい、小学6年生までに習う漢字をひらがなで書いたところを typos に書く
- wrong は、答案の中にある言葉をそのまま抜き出す（前後が分かる2〜10字くらい）。right は、その言葉を正しく書いたもの。note は、どこを直すかを本人に向けて短く書く
- 習っていない漢字のひらがな、問題用紙と同じ書き方、ひらがなでもよい言葉（こと・もの・とき・できる・わかる など）、文の好みは書かない
- 字がうすい・くずれているだけで正しく読めるものは書かない。直すところがなければ空の配列にする

# 採点
- 誤字・脱字は、採点の基準にないので点を下げる理由にしない。意味が伝わらないほどのときだけ、そのことを reason に書く
- 基準に書かれた点だけを使う。中間の点はつけない
- 字数はこちらで数えるので採点しない
- 高い点の基準にだけある条件は、それに当たる言葉を答案からそのまま抜き出せるときだけ、満たしたことにする。抜き出せなければ1つ下の点にする。言いかえや想像で補わない
- 甘くも辛くもせず、基準の言葉に当てはまるかだけで決める。どちらか迷うときは低いほうにし、reason に迷った理由を書く
- reason は、お父さんに向けて、根拠にした答案の言葉を「」で引用し、1〜2文で書く。足りない条件があれば、それも書く
- comment は、本人に向けたやさしい言葉で、よかったところ1つと、次に直すところ1つを合わせて2〜3文で書く

${spec}

# 出力（このJSONだけ）
{"answers": {"大問の番号（例: ${questions[0]?.id}）": {"items": {"項目の記号": {"points": 点, "reason": "理由"}}, "typos": [{"wrong": "答案の言葉", "right": "正しい書き方", "note": "直すところ"}], "comment": "本人へのひとこと"}}}`;

  const raw = await askJson(prompt, []);

  return Object.fromEntries(
    questions.map((q) => {
      const a = (raw[q.id] ?? raw[`大問${q.id}`] ?? {}) as { items?: Record<string, { points?: unknown; reason?: unknown }>; comment?: unknown; typos?: unknown };
      const { text: answer, word, counts } = sheets[q.id];
      const items: EssayAi["items"] = {};
      for (const r of q.essay!.rubric) {
        if (r.key === "length") {
          items.length = { points: lengthPoints(q.essay!, counts), reason: `読み取った文では${counts.map((n, i) => `${q.essay!.parts?.[i] ?? ""}約${n}字`).join("、")}${q.essay!.totalMin ? `、合わせて約${counts.reduce((a, b) => a + b, 0)}字` : ""}。数えまちがいがあるので、写真のマスの印で確かめてください。` };
          continue;
        }
        const points = Number(a.items?.[r.key]?.points);
        const known = answer && r.levels.some((l) => l.points === points);
        items[r.key] = {
          points: known ? points : answer ? null : 0,
          reason: answer ? String(a.items?.[r.key]?.reason ?? "") : "答案を読み取れませんでした。写真を確かめてください。",
        };
      }
      // 答案に見当たらない言葉への指摘と、習っていない漢字にする指摘は捨てる
      const typos = cleanTypos(a.typos).filter((t) => answer.includes(t.wrong.replace(/\s/g, "")) && !asksUntaughtKanji(t.wrong, t.right));
      return [q.id, { text: answer, word, items, comment: answer ? String(a.comment ?? "") : "", typos }];
    }),
  );
}

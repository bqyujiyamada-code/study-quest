// 札幌開成の過去問の「型」。印刷用の早見表と同じ言葉を使う
// どの問題が何型かだけをここに置く（問題の中身は、公開リポジトリなので DB に置く）
export const PATTERNS = [
  { id: "conditions", exam: 1, mark: "①", label: "条件パズル型",
    sign: "「AはBより強い」「となり」「続けて」など、条件がたくさん並ぶ",
    first: ["「Bは最後」のように、入る場所が1つしかないものから書きこむ。", "そこで止まったら、「もしCが2番なら」と仮に入れて試す"],
    care: "答えが出たら、条件を1つずつもう一度確かめる" },
  { id: "tryAll", exam: 1, mark: "②", label: "全部ためす型",
    sign: "「何通り」「最大」「最小」「いちばん短い」",
    first: ["何で分けるかを決めて、もれなく書き出す"],
    care: "1つ見つけても止まらない。ほかもくらべる" },
  { id: "stepByStep", exam: 1, mark: "③", label: "1手ずつ型",
    sign: "1回ごとに、点数や並びが変わっていく",
    first: ["1回ごとに表や図を書き直す。頭の中だけでやらない"],
    care: "「毎回同じ数がふえる」と決めつけない" },
  { id: "time", exam: 1, mark: "④", label: "時間の計算型",
    sign: "発表、移動、待ち時間、「何分」「何秒後」",
    first: ["使う時間を全部書き出す。「間」と「待ち」も数える"],
    care: "5チームなら「間」は4回。最後にもどる道もわすれない" },
  { id: "rule", exam: 1, mark: "⑤", label: "きまり発見型",
    sign: "暗号、マス目、「何回で元にもどる」",
    first: ["例を見くらべて、同じ所をさがす。マス目は1つおきに色をぬる。", "文字が動く問題は、1つの文字（Fなど）を選び、どこへ動くかを順に書く"],
    care: "大きい回数が出たら、元にもどる回数で割って、あまりを見る" },
  { id: "explain", exam: 1, mark: "⑥", label: "手順の説明型",
    sign: "「どのようにすれば」と、やり方を文で聞かれる",
    first: ["「まず〜する。もし〜なら〜。そうでなければ〜」の形で書く"],
    care: "「同じようにする」と短くしない。うまくいかない場合も書く" },
  { id: "compare", exam: 2, mark: "A", label: "くらべる型",
    sign: "「共通する考え方」「違い」「良さ」",
    first: ["表にして、同じ所・ちがう所に線を引く"],
    care: "共通点は、全部に当てはまるか確かめる" },
  { id: "data", exam: 2, mark: "B", label: "資料が理由型",
    sign: "表やグラフから、わかることを使って書く",
    first: ["資料1つにつき、わかることを1行書く"],
    care: "「ふえた」だけにしない。どの資料の、どんな数字や変化かを書く" },
  { id: "proposal", exam: 2, mark: "C", label: "提案と理由型",
    sign: "「提案」「アイディア」「新しい〜」を考える",
    first: ["課題 → 提案 → 理由を1行ずつメモする"],
    care: "だれが・いつ・何をするかまで書く。理由は「すると、〜になるから」" },
  { id: "myExample", exam: 2, mark: "D", label: "自分の例型",
    sign: "「例をあげて」「あなたの考え」「出来事」",
    first: ["例を2つの面でメモする（前と後、良い面と悪い面）"],
    care: "「変わりました」で終わらず、していることを1つ書く" },
  { id: "role", exam: 2, mark: "E", label: "なりきり型",
    sign: "手紙、新聞記事、発表の原稿",
    first: ["だれが・だれに書くかを決め、出来事と気持ちを順番に並べる"],
    care: "決められた言葉、名前の丸、記号の書きわすれに注意" },
] as const;

export type Pattern = (typeof PATTERNS)[number];
export type PatternId = Pattern["id"];

// 過去問ごとの「型 → 問題の番号」。令和7年度 適性Ⅰ 大問1(6) は、どの型にも入らない
const QUESTIONS: Record<string, Partial<Record<PatternId, string[]>>> = {
  h31teki1: { conditions: ["1(1)", "1(2)", "1(3)", "1(4)", "1(5)", "1(6)", "2(1)", "2(2)", "2(3)", "2(4)"] },
  r2teki1: { conditions: ["1(3)かずき", "1(3)あいこ", "1(3)こうき", "1(4)ウ", "1(4)エ", "1(5)かずき", "1(5)あいこ", "1(5)こうき"], tryAll: ["2(5)"], stepByStep: ["1(1)", "1(2)", "2(1)", "2(2)", "2(3)", "2(4)", "2(6)人", "2(6)理由"] },
  r3teki1: { tryAll: ["1(4)"], time: ["1(1)ア", "1(1)イ", "1(1)ウ", "1(1)エ", "1(2)オ", "1(2)カ", "1(3)", "1(5)"], rule: ["2(1)①", "2(1)②", "2(1)③", "2(2)④", "2(2)⑤", "2(3)", "2(4)", "2(5)"] },
  r4teki1: { conditions: ["1(2)", "1(4)", "1(5)"], tryAll: ["1(1)", "2(1)", "2(2)ア", "2(2)イ", "2(2)ウ", "2(3)"], stepByStep: ["2(4)カ", "2(4)キ", "2(5)"], explain: ["1(3)"] },
  r5teki1: { conditions: ["1(3)"], tryAll: ["1(1)", "1(2)", "1(4)", "1(5)"], rule: ["2(1)", "2(2)①", "2(2)②", "2(3)", "2(4)", "2(5)"] },
  r6teki1: { conditions: ["1(2)", "1(5)"], time: ["1(1)", "1(3)", "1(4)", "2(1)", "2(2)", "2(3)", "2(4)", "2(5)①", "2(5)②"] },
  r7teki1: { conditions: ["1(2)", "1(3)", "1(4)", "2(5)"], tryAll: ["2(2)"], stepByStep: ["1(1)", "1(5)", "1(7)"], rule: ["2(1)", "2(3)", "2(4)"], explain: ["1(8)(9)"] },
  r8teki1: { conditions: ["2(1)", "2(2)"], tryAll: ["1(3)", "1(4)"], time: ["1(1)", "1(2)", "1(5)"], rule: ["2(3)", "2(4)", "2(5)", "2(6)"] },
  h31teki2: { compare: ["1(1)", "1(2)"], proposal: ["1(3)"], data: ["2(1)", "2(2)"] },
  r2teki2: { myExample: ["1(1)", "1(2)"], proposal: ["1(3)", "2(2)"], compare: ["2(1)"], data: ["2(3)"] },
  r3teki2: { proposal: ["1(1)", "1(2)", "2(2)"], compare: ["2(1)"] },
  r4teki2: { compare: ["1"], role: ["2"] },
  r5teki2: { compare: ["1(1)"], proposal: ["1(2)"], role: ["2"] },
  r6teki2: { data: ["1(1)"], proposal: ["1(2)"], role: ["2"] },
  r7teki2: { compare: ["1(1)"], proposal: ["1(2)"], data: ["2(1)"], myExample: ["2(2)"] },
  r8teki2: { myExample: ["1(1)", "1(2)"], compare: ["2(1)"], proposal: ["2(2)"] },
  renshu1: { time: ["1(1)", "1(2)", "1(3)"], tryAll: ["1(4)"] },
  renshu2: { stepByStep: ["2(1)", "2(2)"], tryAll: ["2(3)"] },
  renshu3: { conditions: ["3(2)", "3(3)", "3(4)"], time: ["3(1)"] },
  renshu4: { conditions: ["4(2)"], rule: ["4(1)"] },
  renshu5: { stepByStep: ["5(1)", "5(2)"], time: ["5(4)", "5(5)"] },
};

export function patternOf(examId: string | undefined, questionId: string | undefined): Pattern | undefined {
  if (!examId || !questionId) return undefined;
  return PATTERNS.find((p) => QUESTIONS[examId]?.[p.id]?.includes(questionId));
}

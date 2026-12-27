// 過去問・間違いノートの鍵（合言葉でのログイン）
// 娘用（kid）とお父さん用（parent）の2つ。parent は kid の画面も使える
// 合言葉が設定されていないときは誰も通さない
import "server-only";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type Role = "kid" | "parent";

const COOKIE_NAME = "sq_key";
const MAX_AGE = 60 * 60 * 24 * 180; // 180日

// 合言葉を入れたあとの行き先
export const UNLOCK_TARGETS = { mistakes: "/mistakes", exams: "/exams", parent: "/admin/mistakes" } as const;
export type UnlockTarget = keyof typeof UNLOCK_TARGETS;
export function toUnlockTarget(value: unknown): UnlockTarget {
  return value === "parent" || value === "exams" ? value : "mistakes";
}

export const LOCKED_MESSAGE = "鍵がかかっています。合言葉を入れてね。";

function passOf(role: Role) {
  return (role === "parent" ? process.env.PARENT_PASSPHRASE : process.env.KID_PASSPHRASE) || "";
}

function safeEqual(a: string, b: string) {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

// 合言葉も署名に混ぜる（合言葉を変えたら、前に通った端末も入れ直しになる）
function sign(role: Role, expires: string) {
  const secret = process.env.AUTH_SECRET;
  const pass = passOf(role);
  if (!secret || !pass) return null;
  return createHmac("sha256", secret).update(`${role}.${expires}.${pass}`).digest("hex");
}

export function roleForPassphrase(input: string): Role | null {
  const value = input.normalize("NFKC").trim();
  if (!value) return null;
  for (const role of ["parent", "kid"] as const) {
    const pass = passOf(role).normalize("NFKC").trim();
    if (pass && safeEqual(value, pass)) return role;
  }
  return null;
}

export async function startSession(role: Role) {
  const expires = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  const signature = sign(role, expires);
  if (!signature) return false;
  (await cookies()).set(COOKIE_NAME, `${role}.${expires}.${signature}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return true;
}

export async function getRole(): Promise<Role | null> {
  const [role, expires, signature] = ((await cookies()).get(COOKIE_NAME)?.value ?? "").split(".");
  if ((role !== "kid" && role !== "parent") || !expires || !signature) return null;
  if (!(Number(expires) > Date.now() / 1000)) return null;
  const expected = sign(role, expires);
  return expected && safeEqual(signature, expected) ? role : null;
}

export async function hasRole(need: Role) {
  const role = await getRole();
  return role === "parent" || role === need;
}

// 画面用: 通れないときは合言葉の画面へ
export async function requirePage(need: Role, to: UnlockTarget = need === "parent" ? "parent" : "mistakes") {
  if (!(await hasRole(need))) redirect(`/unlock?to=${to}`);
}

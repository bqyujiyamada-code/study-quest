import { hasRole } from "@/lib/auth";
import { fetchPhoto, isPhotoKey } from "@/lib/photos";

// 過去問・答案の写真。鍵を通った人にだけ渡す
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  if (!(await hasRole("kid"))) return new Response("鍵がかかっています", { status: 401 });
  const key = (await params).key.join("/");
  if (!isPhotoKey(key)) return new Response("見つかりません", { status: 404 });
  const res = await fetchPhoto(key);
  if (!res.ok) return new Response("見つかりません", { status: 404 });
  return new Response(res.body, {
    headers: {
      "Content-Type": key.endsWith(".pdf") ? "application/pdf" : key.endsWith(".png") ? "image/png" : "image/jpeg",
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

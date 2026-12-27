// 鍵つきの写真の置き場所。元の置き場（CloudFront）のURLは画面に出さず、/api/photo/ を通して渡す。
// ファイル名には推測できない文字列（UUID）を入れる
import "server-only";
import { CLOUDFRONT_DOMAIN } from "@/lib/s3";

const PHOTO_ROUTE = "/api/photo/";

export function isPhotoKey(key: string) {
  return /^(mistakes\/[\w-]+\/[\w-]+\.(jpg|png)|exams\/[\w-]+\/[\w-]+\.(png|pdf)|answers\/[\w-]+\/[\w-]+\.jpg)$/.test(key);
}

export function photoUrl(key: string) {
  return `${PHOTO_ROUTE}${key}`;
}

export function photoKey(url: string) {
  const key = url.startsWith(PHOTO_ROUTE) ? url.slice(PHOTO_ROUTE.length) : "";
  if (!isPhotoKey(key)) throw new Error("写真の場所が正しくありません");
  return key;
}

export function fetchPhoto(key: string) {
  return fetch(`https://${CLOUDFRONT_DOMAIN}/${key}`, { cache: "no-store" });
}

import { styles } from "@/app/mistakes/styles";

export function PageImages({ urls, pages }: { urls: string[]; pages: number[] }) {
  return (
    <div style={{ marginTop: 8 }}>
      {pages.map((n) => (
        <a key={n} href={urls[n - 1]} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urls[n - 1]} alt={`問題用紙 ${n}ページ`} loading="lazy" style={styles.photo} />
        </a>
      ))}
    </div>
  );
}

import { styles } from "@/app/mistakes/styles";

export function SheetPhotos({ urls }: { urls: string[] }) {
  return (
    <div>
      {urls.map((u, i) => (
        <a key={u} href={u} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u} alt={`送った解答用紙 ${i + 1}枚目`} style={styles.photo} />
        </a>
      ))}
    </div>
  );
}

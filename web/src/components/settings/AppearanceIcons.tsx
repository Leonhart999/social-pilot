import { BookOpen,Download } from "lucide-react";

export function DownloadIcon({ size = 14 }: { size?: number }) {
  return <Download size={size} strokeWidth={1.9} aria-hidden="true" />;
}

export function BookIcon({ size = 14 }: { size?: number }) {
  return <BookOpen size={size} strokeWidth={1.9} aria-hidden="true" />;
}

import { PenLine,Trash2,X } from "lucide-react";

export function TrashIcon({ size = 13 }: { size?: number }) {
  return <Trash2 size={size} strokeWidth={1.9} aria-hidden="true" />;
}

export function EditIcon({ size = 13 }: { size?: number }) {
  return <PenLine size={size} strokeWidth={1.9} aria-hidden="true" />;
}

export function XIcon({ size = 11 }: { size?: number }) {
  return <X size={size} strokeWidth={2.2} aria-hidden="true" />;
}

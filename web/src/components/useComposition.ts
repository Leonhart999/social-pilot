import { useEffect, useState } from "react";
import type { PlatformId } from "../api";
import { platformOrder } from "../workspace";

const empty = {
  title: "",
  summary: "",
  url: "",
  highlightsText: "",
  personaId: "",
  customTagInput: "",
  mediaInput: "",
  tags: [] as string[],
  mediaPaths: [] as string[],
  targetPlatforms: [] as PlatformId[],
};
type Composition = typeof empty;
const memory = new Map<string, Composition>();

function restore(key: string, defaults: PlatformId[]): Composition {
  const fallback = { ...empty, targetPlatforms: defaults };
  const cached = memory.get(key);
  if (cached) return cached;
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      !data ||
      !Object.entries(empty).every(([name, value]) =>
        Array.isArray(value)
          ? Array.isArray(data[name]) && data[name].every((s: unknown) => typeof s === "string")
          : typeof data[name] === "string",
      )
    )
      return fallback;
    return {
      ...data,
      targetPlatforms: data.targetPlatforms.filter((id: PlatformId) => platformOrder.includes(id)),
    };
  } catch {
    return fallback;
  }
}

export function useComposition(mode: "creator" | "pro", initial: PlatformId | null, defaults: PlatformId[]) {
  const key = `social-pilot-composition-v1-${mode}`;
  const [form, setForm] = useState(() => {
    const saved = restore(key, defaults);
    return initial ? { ...saved, targetPlatforms: [initial] } : saved;
  });
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    memory.set(key, form);
    try {
      localStorage.setItem(key, JSON.stringify(form));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [form, key]);
  function field<K extends keyof Composition>(name: K) {
    return (next: Composition[K] | ((previous: Composition[K]) => Composition[K])) => {
      setForm((prev) => ({ ...prev, [name]: typeof next === "function" ? next(prev[name]) : next }));
    };
  }
  function reset(zh: boolean) {
    const hasContent = Object.keys(empty).some(
      (name) => name !== "targetPlatforms" && form[name as keyof Composition].length,
    );
    if (
      hasContent &&
      !window.confirm(
        zh
          ? "清空当前输入并新建内容？已保存的草稿不会删除。"
          : "Clear the current input? Saved drafts will be kept.",
      )
    )
      return false;
    setForm({ ...empty, targetPlatforms: initial ? [initial] : defaults });
    return true;
  }
  return { form, field, reset, saved };
}

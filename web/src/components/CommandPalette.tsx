import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Locale } from "../i18n";

export interface CommandItem {
  id: string;
  group: "platforms" | "workspace" | "actions";
  label: string;
  subtitle?: string;
  keywords?: string[];
  icon?: React.ReactNode;
  shortcut?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  locale: Locale;
  items: CommandItem[];
  onClose: () => void;
}

const GROUP_ORDER: Array<CommandItem["group"]> = ["platforms", "workspace", "actions"];

function fuzzyScore(query: string, candidate: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const text = candidate.toLowerCase();
  if (text === q) return 100;
  if (text.startsWith(q)) return 80;
  const idx = text.indexOf(q);
  if (idx !== -1) return 60 - Math.min(idx, 30);

  // Subsequence fuzzy match
  let qi = 0;
  let score = 0;
  let streak = 0;
  for (let ti = 0; ti < text.length && qi < q.length; ti++) {
    if (text[ti] === q[qi]) {
      qi++;
      streak++;
      score += 2 + streak;
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? score : 0;
}

function scoreCommand(query: string, item: CommandItem): number {
  if (!query.trim()) return 1;
  const fields = [item.label, item.subtitle ?? "", ...(item.keywords ?? []), item.group];
  let best = 0;
  for (const field of fields) {
    if (!field) continue;
    const s = fuzzyScore(query, field);
    if (s > best) best = s;
  }
  return best;
}

export function CommandPalette({ open, locale, items, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const grouped = useMemo(() => {
    const scored = items
      .map((item) => ({ item, score: scoreCommand(query, item) }))
      .filter((entry) => entry.score > 0);

    if (query.trim()) {
      scored.sort((a, b) => b.score - a.score);
    }

    const sections: Array<{ group: CommandItem["group"]; items: CommandItem[] }> = [];
    for (const group of GROUP_ORDER) {
      const groupItems = scored.filter((entry) => entry.item.group === group).map((e) => e.item);
      if (groupItems.length > 0) {
        sections.push({ group, items: groupItems });
      }
    }
    return sections;
  }, [items, query]);

  const flatItems = useMemo(
    () => grouped.flatMap((section) => section.items),
    [grouped],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, flatItems.length]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (flatItems.length === 0) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        const chosen = flatItems[activeIndex];
        if (chosen) {
          onClose();
          chosen.onSelect();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, flatItems, activeIndex, onClose]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>('[data-active="true"]');
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  if (!open) return null;

  const copy =
    locale === "zh"
      ? {
          ariaLabel: "快捷命令面板",
          placeholder: "搜索平台、页面或快捷操作...",
          empty: "没有匹配的命令，换个关键词试试。",
          groups: {
            platforms: "社交平台模块",
            workspace: "工作区视图",
            actions: "快捷操作",
          },
          hintNavigate: "选择",
          hintSelect: "执行",
          hintClose: "关闭",
        }
      : {
          ariaLabel: "Command Palette",
          placeholder: "Search platforms, views, or quick actions...",
          empty: "No matching commands found.",
          groups: {
            platforms: "Platform Modules",
            workspace: "Workspace",
            actions: "Quick Actions",
          },
          hintNavigate: "Navigate",
          hintSelect: "Select",
          hintClose: "Close",
        };

  let runningIndex = -1;

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 120,
        background: "rgba(0, 0, 0, 0.42)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        padding: "11vh 16px 24px",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={copy.ariaLabel}
        style={{
          width: "100%",
          maxWidth: 580,
          background: "var(--bg-surface)",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "0 24px 68px rgba(0, 0, 0, 0.32)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "13px 16px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flexShrink: 0 }}
          >
            <circle cx="11" cy="11" r="7.5" />
            <path d="m20 20-3.8-3.8" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-autocomplete="list"
            value={query}
            placeholder={copy.placeholder}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              border: "none",
              background: "transparent",
              color: "var(--text)",
              fontSize: 14.5,
              outline: "none",
              boxShadow: "none",
            }}
          />
          <kbd
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: "var(--text-muted)",
              background: "var(--bg-segment-track)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: "2px 6px",
            }}
          >
            Esc
          </kbd>
        </div>

        <div
          ref={listRef}
          id={listboxId}
          role="listbox"
          style={{
            maxHeight: 380,
            overflowY: "auto",
            padding: "8px",
          }}
        >
          {flatItems.length === 0 ? (
            <div className="mac-empty" style={{ padding: "32px 16px" }}>
              {copy.empty}
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} style={{ marginBottom: 6 }}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.04em",
                    textTransform: "uppercase",
                    color: "var(--text-muted)",
                    padding: "6px 10px 4px",
                  }}
                >
                  {copy.groups[section.group]}
                </div>
                {section.items.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      data-active={isActive ? "true" : "false"}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onClose();
                        item.onSelect();
                      }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "9px 11px",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        background: isActive ? "var(--accent-soft)" : "transparent",
                        color: isActive ? "var(--accent-text)" : "var(--text)",
                        textAlign: "left",
                        cursor: "pointer",
                        transition: "background 100ms ease",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          minWidth: 0,
                        }}
                      >
                        {item.icon && (
                          <span
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 6,
                              background: isActive
                                ? "var(--bg-surface)"
                                : "var(--bg-surface-subtle)",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            {item.icon}
                          </span>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13.5,
                              fontWeight: isActive ? 600 : 500,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.label}
                          </div>
                          {item.subtitle && (
                            <div
                              style={{
                                fontSize: 11.5,
                                color: "var(--text-muted)",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {item.subtitle}
                            </div>
                          )}
                        </div>
                      </div>

                      {item.shortcut && (
                        <kbd
                          style={{
                            flexShrink: 0,
                            fontSize: 11,
                            fontWeight: 600,
                            fontFamily:
                              '"SF Mono", "JetBrains Mono", "Cascadia Code", Consolas, monospace',
                            color: isActive ? "var(--accent-text)" : "var(--text-muted)",
                            background: isActive
                              ? "var(--bg-surface)"
                              : "var(--bg-segment-track)",
                            border: "1px solid var(--border)",
                            borderRadius: 6,
                            padding: "2px 6px",
                          }}
                        >
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "8px 14px",
            borderTop: "1px solid var(--border)",
            background: "var(--bg-surface-subtle)",
            fontSize: 11.5,
            color: "var(--text-muted)",
          }}
        >
          <div className="mac-row" style={{ gap: 12 }}>
            <span>↑↓ {copy.hintNavigate}</span>
            <span>↵ {copy.hintSelect}</span>
            <span>Esc {copy.hintClose}</span>
          </div>
          <span style={{ fontVariantNumeric: "tabular-nums" }}>{flatItems.length}</span>
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;

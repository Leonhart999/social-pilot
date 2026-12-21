import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Eye, EyeOff, RotateCcw } from "lucide-react";
import type { PlatformId, SocialAccount } from "../api";
import type { Messages } from "../i18n";
import { PLATFORM_META, PlatformIcon } from "../platforms";
import { isDemoAccount } from "../workspace";

const ORDER_STORAGE_KEY = "social-pilot:pro-sidebar-platform-order";
const HIDDEN_STORAGE_KEY = "social-pilot:pro-sidebar-platform-hidden";

function readStoredPlatformList(key: string, validSet: Set<PlatformId>): PlatformId[] | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const seen = new Set<PlatformId>();
    const result: PlatformId[] = [];
    for (const item of parsed) {
      if (
        typeof item === "string" &&
        validSet.has(item as PlatformId) &&
        !seen.has(item as PlatformId)
      ) {
        seen.add(item as PlatformId);
        result.push(item as PlatformId);
      }
    }
    return result;
  } catch {
    return null;
  }
}

export interface ProPlatformListProps {
  isZh: boolean;
  resolvedTheme: "light" | "dark";
  t: Messages;
  platforms: PlatformId[];
  accountsByPlatform: Map<PlatformId, SocialAccount[]>;
  selectedPlatform: PlatformId | null;
  onSelectPlatform: (pid: PlatformId) => void;
}

export function ProPlatformList({
  isZh,
  resolvedTheme,
  t,
  platforms,
  accountsByPlatform,
  selectedPlatform,
  onSelectPlatform,
}: ProPlatformListProps) {
  const validSet = useMemo(() => new Set<PlatformId>(platforms), [platforms]);

  const [customOrder, setCustomOrder] = useState<PlatformId[] | null>(() =>
    readStoredPlatformList(ORDER_STORAGE_KEY, validSet)
  );
  const [hiddenList, setHiddenList] = useState<PlatformId[]>(
    () => readStoredPlatformList(HIDDEN_STORAGE_KEY, validSet) ?? []
  );
  const [showHidden, setShowHidden] = useState(false);
  const [draggedPid, setDraggedPid] = useState<PlatformId | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    pid: PlatformId;
    position: "before" | "after";
  } | null>(null);

  useEffect(() => {
    try {
      if (customOrder) {
        window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(customOrder));
      } else {
        window.localStorage.removeItem(ORDER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private-mode errors.
    }
  }, [customOrder]);

  useEffect(() => {
    try {
      if (hiddenList.length > 0) {
        window.localStorage.setItem(HIDDEN_STORAGE_KEY, JSON.stringify(hiddenList));
      } else {
        window.localStorage.removeItem(HIDDEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private-mode errors.
    }
  }, [hiddenList]);

  const connectedRealPlatforms = useMemo(() => {
    const connected = new Set<PlatformId>();
    for (const pid of platforms) {
      const list = accountsByPlatform.get(pid) ?? [];
      if (list.some((a) => !isDemoAccount(a) && a.status === "connected")) {
        connected.add(pid);
      }
    }
    return connected;
  }, [platforms, accountsByPlatform]);

  const hiddenSet = useMemo(() => new Set<PlatformId>(hiddenList), [hiddenList]);

  // Default order places logged-in platforms on top while preserving relative order in each group.
  const orderedPlatforms = useMemo(() => {
    if (customOrder && customOrder.length > 0) {
      const seen = new Set<PlatformId>();
      const merged: PlatformId[] = [];
      for (const pid of customOrder) {
        if (validSet.has(pid) && !seen.has(pid)) {
          seen.add(pid);
          merged.push(pid);
        }
      }
      for (const pid of platforms) {
        if (!seen.has(pid)) {
          seen.add(pid);
          merged.push(pid);
        }
      }
      return merged;
    }

    const connected: PlatformId[] = [];
    const unconnected: PlatformId[] = [];
    for (const pid of platforms) {
      if (connectedRealPlatforms.has(pid)) {
        connected.push(pid);
      } else {
        unconnected.push(pid);
      }
    }
    return [...connected, ...unconnected];
  }, [customOrder, platforms, validSet, connectedRealPlatforms]);

  const visiblePlatforms = useMemo(
    () => orderedPlatforms.filter((pid) => !hiddenSet.has(pid)),
    [orderedPlatforms, hiddenSet]
  );

  const hiddenPlatforms = useMemo(
    () => orderedPlatforms.filter((pid) => hiddenSet.has(pid)),
    [orderedPlatforms, hiddenSet]
  );

  const handleHide = useCallback((pid: PlatformId) => {
    setHiddenList((prev) => (prev.includes(pid) ? prev : [...prev, pid]));
  }, []);

  const handleUnhide = useCallback((pid: PlatformId) => {
    setHiddenList((prev) => prev.filter((item) => item !== pid));
  }, []);

  const handleReset = useCallback(() => {
    setCustomOrder(null);
    setHiddenList([]);
    setShowHidden(false);
  }, []);

  const handleDragStart = useCallback((e: React.DragEvent, pid: PlatformId) => {
    setDraggedPid(pid);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", pid);
  }, []);

  const handleDragOver = useCallback(
    (e: React.DragEvent, targetPid: PlatformId) => {
      if (!draggedPid || draggedPid === targetPid) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      const rect = e.currentTarget.getBoundingClientRect();
      const position: "before" | "after" =
        e.clientY < rect.top + rect.height / 2 ? "before" : "after";
      setDropTarget((prev) =>
        prev?.pid === targetPid && prev.position === position
          ? prev
          : { pid: targetPid, position }
      );
    },
    [draggedPid]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent, targetPid: PlatformId) => {
      e.preventDefault();
      const sourcePid = draggedPid;
      if (!sourcePid || sourcePid === targetPid) {
        setDraggedPid(null);
        setDropTarget(null);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const position: "before" | "after" =
        e.clientY < rect.top + rect.height / 2 ? "before" : "after";

      const next = orderedPlatforms.filter((pid) => pid !== sourcePid);
      const targetIndex = next.indexOf(targetPid);
      if (targetIndex !== -1) {
        const insertIndex = position === "before" ? targetIndex : targetIndex + 1;
        next.splice(insertIndex, 0, sourcePid);
        setCustomOrder(next);
      }
      setDraggedPid(null);
      setDropTarget(null);
    },
    [draggedPid, orderedPlatforms]
  );

  const handleDragEnd = useCallback(() => {
    setDraggedPid(null);
    setDropTarget(null);
  }, []);

  const isCustomized = customOrder !== null || hiddenList.length > 0;

  return (
    <div className="cc-sidebar-platforms">
      <div className="cc-sidebar-section-header">
        <div className="cc-sidebar-section-label">{t.sidebarPlatforms}</div>
        {isCustomized && (
          <button
            type="button"
            className="cc-sidebar-section-reset"
            title={isZh ? "恢复默认排序并显示全部" : "Reset order and show all"}
            aria-label={isZh ? "恢复默认排序并显示全部" : "Reset order and show all"}
            onClick={handleReset}
          >
            <RotateCcw size={12} />
          </button>
        )}
      </div>

      {visiblePlatforms.map((pid) => {
        const meta = PLATFORM_META[pid];
        const pText = t.platforms[pid];
        const hasRealConnected = connectedRealPlatforms.has(pid);
        const isSelected = selectedPlatform === pid;
        const brandColor =
          pid === "x" && resolvedTheme === "dark" ? "#f5f5f7" : meta.accent;
        const isDragging = draggedPid === pid;
        const isDropBefore = dropTarget?.pid === pid && dropTarget.position === "before";
        const isDropAfter = dropTarget?.pid === pid && dropTarget.position === "after";

        return (
          <div
            key={pid}
            draggable
            className={`cc-sidebar-platform-row${isDragging ? " is-dragging" : ""}${
              isDropBefore ? " drop-before" : ""
            }${isDropAfter ? " drop-after" : ""}`}
            onDragStart={(e) => handleDragStart(e, pid)}
            onDragOver={(e) => handleDragOver(e, pid)}
            onDrop={(e) => handleDrop(e, pid)}
            onDragEnd={handleDragEnd}
          >
            <button
              type="button"
              className={`cc-sidebar-item ${isSelected ? "active" : ""}`}
              title={isZh ? `${pText.name}（可拖动排序）` : `${pText.name} (drag to reorder)`}
              aria-label={pText.name}
              onClick={() => onSelectPlatform(pid)}
            >
              <span className="cc-sidebar-item-left">
                <span className="cc-sidebar-icon" style={{ color: brandColor }}>
                  <PlatformIcon platform={pid} size={17} />
                </span>
                <span className="cc-sidebar-label">{pText.name}</span>
              </span>
              {hasRealConnected && (
                <span
                  className="cc-sidebar-dot ok"
                  title={isZh ? "已连接真实账号" : "Connected"}
                />
              )}
            </button>
            <button
              type="button"
              className="cc-sidebar-hide-btn"
              title={isZh ? `隐藏 ${pText.name}` : `Hide ${pText.name}`}
              aria-label={isZh ? `隐藏 ${pText.name}` : `Hide ${pText.name}`}
              onClick={(e) => {
                e.stopPropagation();
                handleHide(pid);
              }}
            >
              <EyeOff size={13} />
            </button>
          </div>
        );
      })}

      {hiddenPlatforms.length > 0 && (
        <div className="cc-sidebar-hidden-group">
          <button
            type="button"
            className="cc-sidebar-hidden-toggle"
            aria-expanded={showHidden}
            onClick={() => setShowHidden((prev) => !prev)}
          >
            {showHidden ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>
              {isZh
                ? `已隐藏 (${hiddenPlatforms.length})`
                : `Hidden (${hiddenPlatforms.length})`}
            </span>
          </button>

          {showHidden && (
            <div className="cc-sidebar-hidden-list">
              {hiddenPlatforms.map((pid) => {
                const meta = PLATFORM_META[pid];
                const pText = t.platforms[pid];
                const isSelected = selectedPlatform === pid;
                const brandColor =
                  pid === "x" && resolvedTheme === "dark" ? "#f5f5f7" : meta.accent;

                return (
                  <div key={pid} className="cc-sidebar-platform-row is-hidden-item">
                    <button
                      type="button"
                      className={`cc-sidebar-item ${isSelected ? "active" : ""}`}
                      title={pText.name}
                      aria-label={pText.name}
                      onClick={() => onSelectPlatform(pid)}
                    >
                      <span className="cc-sidebar-item-left">
                        <span className="cc-sidebar-icon" style={{ color: brandColor }}>
                          <PlatformIcon platform={pid} size={17} />
                        </span>
                        <span className="cc-sidebar-label">{pText.name}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="cc-sidebar-unhide-btn"
                      title={isZh ? `显示 ${pText.name}` : `Show ${pText.name}`}
                      aria-label={isZh ? `显示 ${pText.name}` : `Show ${pText.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUnhide(pid);
                      }}
                    >
                      <Eye size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import React, { useMemo, useState } from "react";
import { Calendar } from "lucide-react";
import type { AuditLogEntry, PostDraft } from "../api";

export type HeatmapRange = "1y" | "30d" | "7d";

export interface ActivityHeatmapProps {
  audit: AuditLogEntry[];
  drafts: PostDraft[];
  lang: "zh" | "en";
  weeks?: number;
  defaultRange?: HeatmapRange;
}

interface DayCell {
  key: string;
  date: Date;
  auditCount: number;
  draftCount: number;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
  outOfRange?: boolean;
}

interface HoveredYearCell {
  cell: DayCell;
  weekIdx: number;
  dayIdx: number;
}

const TOKENS = {
  bgCard: "var(--bg-card, var(--bg-surface, #ffffff))",
  bgSubtle: "var(--bg-subtle, var(--bg-surface-subtle, #f4f4f5))",
  borderSubtle: "var(--border-subtle, var(--border, rgba(0, 0, 0, 0.08)))",
  borderStrong: "var(--border-strong, rgba(0, 0, 0, 0.14))",
  textPrimary: "var(--text-primary, var(--text, #18181b))",
  textSecondary: "var(--text-secondary, #52525b)",
  textMuted: "var(--text-muted, #71717a)",
  accent: "var(--accent, #2563eb)",
  radiusSm: "var(--radius-sm, 6px)",
  radiusMd: "var(--radius-md, 10px)",
  radiusLg: "var(--radius-lg, 14px)",
};

const LEVEL_OPACITY: Record<0 | 1 | 2 | 3 | 4, number> = {
  0: 0,
  1: 0.24,
  2: 0.46,
  3: 0.72,
  4: 1,
};

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Monday-first index: 0 = Mon ... 6 = Sun */
function mondayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

function parseTimestamp(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function bucketLevel(count: number, maxCount: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (maxCount <= 1) return 4;
  if (maxCount <= 4) {
    return Math.min(4, Math.max(1, count)) as 1 | 2 | 3 | 4;
  }
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

function formatMonthLabel(date: Date, lang: "zh" | "en"): string {
  const m = date.getMonth();
  if (lang === "zh") {
    return `${m + 1}月`;
  }
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return months[m];
}

function formatShortWeekday(date: Date, lang: "zh" | "en"): string {
  const zh = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  const en = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (lang === "zh" ? zh : en)[date.getDay()];
}

function formatTooltipDate(date: Date, lang: "zh" | "en"): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d} (${formatShortWeekday(date, lang)})`;
}

function formatMonthDay(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${m}/${d}`;
}

export function ActivityHeatmap({
  audit,
  drafts,
  lang,
  defaultRange = "1y",
}: ActivityHeatmapProps) {
  const [range, setRange] = useState<HeatmapRange>(defaultRange);
  const [hoveredYear, setHoveredYear] = useState<HoveredYearCell | null>(null);
  const [hoveredDay, setHoveredDay] = useState<DayCell | null>(null);

  const countsByDay = useMemo(() => {
    const counts = new Map<string, { audit: number; draft: number }>();
    const bump = (key: string, kind: "audit" | "draft") => {
      const existing = counts.get(key) ?? { audit: 0, draft: 0 };
      existing[kind] += 1;
      counts.set(key, existing);
    };
    for (const entry of audit) {
      const dt = parseTimestamp(entry.createdAt);
      if (dt) bump(toLocalDayKey(dt), "audit");
    }
    for (const draft of drafts) {
      const dt = parseTimestamp(draft.createdAt);
      if (dt) bump(toLocalDayKey(dt), "draft");
    }
    return counts;
  }, [audit, drafts]);

  const yearWeeks = 52;

  const yearData = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thisMonday = addDays(today, -mondayIndex(today));
    const startMonday = addDays(thisMonday, -((yearWeeks - 1) * 7));

    let maxInWindow = 0;
    let total = 0;
    let active = 0;

    const rawWeeks: Array<Array<Omit<DayCell, "level">>> = [];
    const months: Array<{ weekIdx: number; label: string }> = [];
    let lastMonth = -1;

    for (let w = 0; w < yearWeeks; w += 1) {
      const col: Array<Omit<DayCell, "level">> = [];
      const colDate = addDays(startMonday, w * 7);
      const colMonth = colDate.getMonth();
      if (colMonth !== lastMonth) {
        const label = formatMonthLabel(colDate, lang);
        const prev = months[months.length - 1];
        if (prev && w - prev.weekIdx < 3) {
          months[months.length - 1] = { weekIdx: w, label };
        } else {
          months.push({ weekIdx: w, label });
        }
        lastMonth = colMonth;
      }

      for (let d = 0; d < 7; d += 1) {
        const cellDate = addDays(startMonday, w * 7 + d);
        const key = toLocalDayKey(cellDate);
        const future = cellDate.getTime() > today.getTime();
        const entry = future ? undefined : countsByDay.get(key);
        const auditCount = entry?.audit ?? 0;
        const draftCount = entry?.draft ?? 0;
        const sum = auditCount + draftCount;

        if (!future && sum > 0) {
          total += sum;
          active += 1;
          if (sum > maxInWindow) maxInWindow = sum;
        }

        col.push({
          key,
          date: cellDate,
          auditCount,
          draftCount,
          total: sum,
          future,
        });
      }
      rawWeeks.push(col);
    }

    const leveledGrid: DayCell[][] = rawWeeks.map((col) =>
      col.map((cell) => ({
        ...cell,
        level: cell.future ? 0 : bucketLevel(cell.total, maxInWindow),
      })),
    );

    return {
      grid: leveledGrid,
      monthLabels: months,
      totalEvents: total,
      activeDays: active,
    };
  }, [countsByDay, lang]);

  const monthData = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startWindow = addDays(today, -29);
    const gridStart = addDays(startWindow, -mondayIndex(startWindow));
    const gridEnd = addDays(today, 6 - mondayIndex(today));

    let maxInWindow = 0;
    let total = 0;
    let active = 0;

    const rawCells: Array<Omit<DayCell, "level">> = [];
    for (let cursor = gridStart; cursor.getTime() <= gridEnd.getTime(); cursor = addDays(cursor, 1)) {
      const key = toLocalDayKey(cursor);
      const future = cursor.getTime() > today.getTime();
      const outOfRange = cursor.getTime() < startWindow.getTime() || future;
      const entry = outOfRange ? undefined : countsByDay.get(key);
      const auditCount = entry?.audit ?? 0;
      const draftCount = entry?.draft ?? 0;
      const sum = auditCount + draftCount;

      if (!outOfRange && sum > 0) {
        total += sum;
        active += 1;
        if (sum > maxInWindow) maxInWindow = sum;
      }

      rawCells.push({
        key,
        date: cursor,
        auditCount,
        draftCount,
        total: sum,
        future,
        outOfRange,
      });
    }

    const cells: DayCell[] = rawCells.map((cell) => ({
      ...cell,
      level: cell.outOfRange ? 0 : bucketLevel(cell.total, maxInWindow),
    }));

    return { cells, totalEvents: total, activeDays: active };
  }, [countsByDay]);

  const weekData = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startWindow = addDays(today, -6);

    let maxInWindow = 0;
    let total = 0;
    let active = 0;

    const rawCells: Array<Omit<DayCell, "level">> = [];
    for (let i = 0; i < 7; i += 1) {
      const cursor = addDays(startWindow, i);
      const key = toLocalDayKey(cursor);
      const entry = countsByDay.get(key);
      const auditCount = entry?.audit ?? 0;
      const draftCount = entry?.draft ?? 0;
      const sum = auditCount + draftCount;

      if (sum > 0) {
        total += sum;
        active += 1;
        if (sum > maxInWindow) maxInWindow = sum;
      }

      rawCells.push({
        key,
        date: cursor,
        auditCount,
        draftCount,
        total: sum,
        future: false,
      });
    }

    const cells: DayCell[] = rawCells.map((cell) => ({
      ...cell,
      level: bucketLevel(cell.total, maxInWindow),
    }));

    return { cells, totalEvents: total, activeDays: active };
  }, [countsByDay]);

  const activeStats =
    range === "1y"
      ? { totalEvents: yearData.totalEvents, activeDays: yearData.activeDays }
      : range === "30d"
        ? { totalEvents: monthData.totalEvents, activeDays: monthData.activeDays }
        : { totalEvents: weekData.totalEvents, activeDays: weekData.activeDays };

  const copy =
    lang === "zh"
      ? {
          title: "活动热力图",
          ranges: [
            { id: "1y" as const, label: "近 1 年" },
            { id: "30d" as const, label: "30 天" },
            { id: "7d" as const, label: "7 天" },
          ],
          summary: `共 ${activeStats.totalEvents} 条记录 · ${activeStats.activeDays} 天活跃`,
          less: "少",
          more: "多",
          events: "次活动",
          auditLabel: "审计",
          draftLabel: "草稿",
          noActivity: "无记录",
          weekdaysFull: ["一", "二", "三", "四", "五", "六", "日"],
          weekdaysShort: [
            { row: 0, text: "一" },
            { row: 2, text: "三" },
            { row: 4, text: "五" },
          ],
        }
      : {
          title: "Activity Heatmap",
          ranges: [
            { id: "1y" as const, label: "1Y" },
            { id: "30d" as const, label: "30D" },
            { id: "7d" as const, label: "7D" },
          ],
          summary: `${activeStats.totalEvents} events · ${activeStats.activeDays} active days`,
          less: "Less",
          more: "More",
          events: "events",
          auditLabel: "Audit",
          draftLabel: "Drafts",
          noActivity: "No activity",
          weekdaysFull: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
          weekdaysShort: [
            { row: 0, text: "Mon" },
            { row: 2, text: "Wed" },
            { row: 4, text: "Fri" },
          ],
        };

  // Year SVG dimensions (52 columns)
  const cellSize = 10;
  const cellGap = 2.5;
  const step = cellSize + cellGap;
  const leftPad = 24;
  const topPad = 16;
  const svgWidth = leftPad + yearWeeks * step - cellGap + 2;
  const svgHeight = topPad + 7 * step - cellGap + 2;

  const tooltipLeftPct = hoveredYear
    ? ((leftPad + hoveredYear.weekIdx * step + cellSize / 2) / svgWidth) * 100
    : 50;
  const tooltipTopPct = hoveredYear
    ? ((topPad + hoveredYear.dayIdx * step) / svgHeight) * 100
    : 0;

  return (
    <div
      style={{
        background: TOKENS.bgCard,
        border: `1px solid ${TOKENS.borderSubtle}`,
        borderRadius: TOKENS.radiusLg,
        padding: 16,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 12,
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* Header: Title + 3-Range Switcher */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 14,
            fontWeight: 600,
            color: TOKENS.textPrimary,
          }}
        >
          <Calendar size={15} strokeWidth={1.9} color={TOKENS.accent} aria-hidden="true" />
          <span>{copy.title}</span>
        </div>

        <div
          role="tablist"
          aria-label={copy.title}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            padding: 2,
            borderRadius: 8,
            background: TOKENS.bgSubtle,
            border: `1px solid ${TOKENS.borderSubtle}`,
          }}
        >
          {copy.ranges.map((item) => {
            const active = range === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setRange(item.id);
                  setHoveredYear(null);
                  setHoveredDay(null);
                }}
                style={{
                  padding: "3px 8px",
                  borderRadius: 6,
                  border: "none",
                  background: active ? TOKENS.bgCard : "transparent",
                  color: active ? TOKENS.textPrimary : TOKENS.textMuted,
                  fontSize: 11,
                  fontWeight: active ? 600 : 500,
                  cursor: "pointer",
                  boxShadow: active ? "0 1px 2px rgba(0, 0, 0, 0.08)" : "none",
                  transition: "background-color 120ms ease, color 120ms ease",
                  whiteSpace: "nowrap",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      {range === "1y" && (
        <div
          style={{
            position: "relative",
            width: "100%",
            paddingTop: 2,
            paddingBottom: 2,
          }}
          onMouseLeave={() => setHoveredYear(null)}
        >
          <div style={{ position: "relative", width: "100%" }}>
            <svg
              width="100%"
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              role="img"
              aria-label={`${copy.title}: ${copy.summary}`}
              style={{ display: "block", width: "100%", height: "auto" }}
            >
              {yearData.monthLabels.map((m) => (
                <text
                  key={`${m.weekIdx}-${m.label}`}
                  x={leftPad + m.weekIdx * step}
                  y={10}
                  fontSize={9.5}
                  fill={TOKENS.textMuted}
                  style={{ userSelect: "none" }}
                >
                  {m.label}
                </text>
              ))}

              {copy.weekdaysShort.map((wd) => (
                <text
                  key={wd.row}
                  x={0}
                  y={topPad + wd.row * step + cellSize - 1.5}
                  fontSize={9.5}
                  fill={TOKENS.textMuted}
                  style={{ userSelect: "none" }}
                >
                  {wd.text}
                </text>
              ))}

              {yearData.grid.map((col, wIdx) =>
                col.map((cell, dIdx) => {
                  const x = leftPad + wIdx * step;
                  const y = topPad + dIdx * step;
                  const isHovered =
                    hoveredYear?.weekIdx === wIdx && hoveredYear?.dayIdx === dIdx;

                  if (cell.future) {
                    return (
                      <rect
                        key={cell.key}
                        x={x}
                        y={y}
                        width={cellSize}
                        height={cellSize}
                        rx={2.2}
                        fill={TOKENS.bgSubtle}
                        fillOpacity={0.35}
                      />
                    );
                  }

                  return (
                    <g
                      key={cell.key}
                      onMouseEnter={() => setHoveredYear({ cell, weekIdx: wIdx, dayIdx: dIdx })}
                      style={{ cursor: "pointer" }}
                    >
                      <rect
                        x={x}
                        y={y}
                        width={cellSize}
                        height={cellSize}
                        rx={2.2}
                        fill={TOKENS.bgSubtle}
                        stroke={isHovered ? TOKENS.textPrimary : TOKENS.borderSubtle}
                        strokeWidth={isHovered ? 1.1 : 0.6}
                      />
                      {cell.level > 0 && (
                        <rect
                          x={x}
                          y={y}
                          width={cellSize}
                          height={cellSize}
                          rx={2.2}
                          fill={TOKENS.accent}
                          fillOpacity={LEVEL_OPACITY[cell.level]}
                          pointerEvents="none"
                        />
                      )}
                    </g>
                  );
                }),
              )}
            </svg>

            {hoveredYear && (
              <div
                role="tooltip"
                style={{
                  position: "absolute",
                  left: `${Math.max(16, Math.min(84, tooltipLeftPct))}%`,
                  top: `${Math.max(0, tooltipTopPct)}%`,
                  transform: "translate(-50%, calc(-100% - 6px))",
                  pointerEvents: "none",
                  zIndex: 10,
                  background: TOKENS.bgCard,
                  border: `1px solid ${TOKENS.borderStrong}`,
                  borderRadius: TOKENS.radiusSm,
                  padding: "5px 8px",
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.14)",
                  whiteSpace: "nowrap",
                  fontSize: 11,
                  lineHeight: 1.35,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <div style={{ fontWeight: 600, color: TOKENS.textPrimary }}>
                  {formatTooltipDate(hoveredYear.cell.date, lang)}
                </div>
                <div style={{ color: TOKENS.textSecondary }}>
                  {hoveredYear.cell.total === 0 ? (
                    copy.noActivity
                  ) : (
                    <>
                      <strong>{hoveredYear.cell.total}</strong> {copy.events} ({copy.auditLabel}{" "}
                      {hoveredYear.cell.auditCount} · {copy.draftLabel} {hoveredYear.cell.draftCount})
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {range === "30d" && (
        <div
          style={{ display: "flex", flexDirection: "column", gap: 6 }}
          onMouseLeave={() => setHoveredDay(null)}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gap: 5,
              fontSize: 10.5,
              color: TOKENS.textMuted,
              textAlign: "center",
            }}
          >
            {copy.weekdaysFull.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gap: 5,
            }}
          >
            {monthData.cells.map((cell) => {
              const isSelected = hoveredDay?.key === cell.key;
              const isStrong = cell.level >= 3;
              return (
                <div
                  key={cell.key}
                  onMouseEnter={() => !cell.outOfRange && setHoveredDay(cell)}
                  title={
                    cell.outOfRange
                      ? undefined
                      : `${formatTooltipDate(cell.date, lang)}: ${
                          cell.total === 0
                            ? copy.noActivity
                            : `${cell.total} ${copy.events} (${copy.auditLabel} ${cell.auditCount} · ${copy.draftLabel} ${cell.draftCount})`
                        }`
                  }
                  style={{
                    position: "relative",
                    height: 30,
                    borderRadius: 6,
                    border: `1px solid ${
                      isSelected ? TOKENS.textPrimary : TOKENS.borderSubtle
                    }`,
                    background: TOKENS.bgSubtle,
                    opacity: cell.outOfRange ? 0.3 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0 7px",
                    fontSize: 11,
                    fontVariantNumeric: "tabular-nums",
                    cursor: cell.outOfRange ? "default" : "pointer",
                    overflow: "hidden",
                  }}
                >
                  {cell.level > 0 && (
                    <span
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: TOKENS.accent,
                        opacity: LEVEL_OPACITY[cell.level],
                        pointerEvents: "none",
                      }}
                    />
                  )}
                  <span
                    style={{
                      position: "relative",
                      fontWeight: 500,
                      color: isStrong ? "#ffffff" : TOKENS.textSecondary,
                    }}
                  >
                    {cell.date.getDate()}
                  </span>
                  {!cell.outOfRange && cell.total > 0 && (
                    <span
                      style={{
                        position: "relative",
                        fontSize: 10,
                        fontWeight: 600,
                        color: isStrong ? "#ffffff" : TOKENS.textPrimary,
                      }}
                    >
                      {cell.total}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {range === "7d" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            gap: 6,
          }}
          onMouseLeave={() => setHoveredDay(null)}
        >
          {weekData.cells.map((cell) => {
            const isSelected = hoveredDay?.key === cell.key;
            const isStrong = cell.level >= 3;
            return (
              <div
                key={cell.key}
                onMouseEnter={() => setHoveredDay(cell)}
                title={`${formatTooltipDate(cell.date, lang)}: ${
                  cell.total === 0
                    ? copy.noActivity
                    : `${cell.total} ${copy.events} (${copy.auditLabel} ${cell.auditCount} · ${copy.draftLabel} ${cell.draftCount})`
                }`}
                style={{
                  position: "relative",
                  borderRadius: 8,
                  border: `1px solid ${
                    isSelected ? TOKENS.textPrimary : TOKENS.borderSubtle
                  }`,
                  background: TOKENS.bgSubtle,
                  padding: "10px 6px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  fontVariantNumeric: "tabular-nums",
                  cursor: "pointer",
                  overflow: "hidden",
                }}
              >
                {cell.level > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: TOKENS.accent,
                      opacity: LEVEL_OPACITY[cell.level],
                      pointerEvents: "none",
                    }}
                  />
                )}
                <span
                  style={{
                    position: "relative",
                    fontSize: 10.5,
                    color: isStrong ? "rgba(255,255,255,0.85)" : TOKENS.textMuted,
                  }}
                >
                  {formatShortWeekday(cell.date, lang)}
                </span>
                <span
                  style={{
                    position: "relative",
                    fontSize: 16,
                    fontWeight: 700,
                    color: isStrong
                      ? "#ffffff"
                      : cell.total > 0
                        ? TOKENS.textPrimary
                        : TOKENS.textMuted,
                  }}
                >
                  {cell.total}
                </span>
                <span
                  style={{
                    position: "relative",
                    fontSize: 10,
                    color: isStrong ? "rgba(255,255,255,0.8)" : TOKENS.textMuted,
                  }}
                >
                  {formatMonthDay(cell.date)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer: Summary / Hover Detail + Legend */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
          fontSize: 11,
          color: TOKENS.textMuted,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span>
          {hoveredDay
            ? `${formatTooltipDate(hoveredDay.date, lang)} · ${
                hoveredDay.total === 0
                  ? copy.noActivity
                  : `${hoveredDay.total} ${copy.events} (${copy.auditLabel} ${hoveredDay.auditCount} · ${copy.draftLabel} ${hoveredDay.draftCount})`
              }`
            : copy.summary}
        </span>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span>{copy.less}</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <svg key={lvl} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <rect
                x="0.5"
                y="0.5"
                width="9"
                height="9"
                rx="2"
                fill={TOKENS.bgSubtle}
                stroke={TOKENS.borderSubtle}
                strokeWidth="0.75"
              />
              {lvl > 0 && (
                <rect
                  x="0.5"
                  y="0.5"
                  width="9"
                  height="9"
                  rx="2"
                  fill={TOKENS.accent}
                  fillOpacity={LEVEL_OPACITY[lvl]}
                />
              )}
            </svg>
          ))}
          <span>{copy.more}</span>
        </div>
      </div>
    </div>
  );
}

export default ActivityHeatmap;
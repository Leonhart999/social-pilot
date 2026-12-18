import React, { useMemo, useState } from "react";
import type { AuditLogEntry, PostDraft } from "../api";

export interface ActivityHeatmapProps {
  audit: AuditLogEntry[];
  drafts: PostDraft[];
  lang: "zh" | "en";
  weeks?: number;
}

interface DayCell {
  key: string;
  date: Date;
  auditCount: number;
  draftCount: number;
  total: number;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

interface HoveredCell {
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

function formatTooltipDate(date: Date, lang: "zh" | "en"): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  if (lang === "zh") {
    const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
    return `${y}-${m}-${d} (${weekdays[date.getDay()]})`;
  }
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `${y}-${m}-${d} (${weekdays[date.getDay()]})`;
}

export function ActivityHeatmap({
  audit,
  drafts,
  lang,
  weeks = 12,
}: ActivityHeatmapProps) {
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const clampedWeeks = Math.max(1, Math.min(53, Math.round(weeks)));

  const { grid, monthLabels, totalEvents, activeDays } = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thisMonday = addDays(today, -mondayIndex(today));
    const startMonday = addDays(thisMonday, -((clampedWeeks - 1) * 7));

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

    let maxInWindow = 0;
    let total = 0;
    let active = 0;

    const rawWeeks: Array<Array<Omit<DayCell, "level">>> = [];
    const months: Array<{ weekIdx: number; label: string }> = [];
    let lastMonth = -1;

    for (let w = 0; w < clampedWeeks; w += 1) {
      const col: Array<Omit<DayCell, "level">> = [];
      const colDate = addDays(startMonday, w * 7);
      const colMonth = colDate.getMonth();
      if (colMonth !== lastMonth) {
        months.push({ weekIdx: w, label: formatMonthLabel(colDate, lang) });
        lastMonth = colMonth;
      }

      for (let d = 0; d < 7; d += 1) {
        const cellDate = addDays(startMonday, w * 7 + d);
        const key = toLocalDayKey(cellDate);
        const future = cellDate.getTime() > today.getTime();
        const entry = future ? undefined : counts.get(key);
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
  }, [audit, drafts, clampedWeeks, lang]);

  const cellSize = 13;
  const cellGap = 3;
  const step = cellSize + cellGap;
  const leftPad = 30;
  const topPad = 18;
  const svgWidth = leftPad + clampedWeeks * step - cellGap + 4;
  const svgHeight = topPad + 7 * step - cellGap + 4;

  const weekdayLabels =
    lang === "zh"
      ? [
          { row: 0, text: "一" },
          { row: 2, text: "三" },
          { row: 4, text: "五" },
        ]
      : [
          { row: 0, text: "Mon" },
          { row: 2, text: "Wed" },
          { row: 4, text: "Fri" },
        ];

  const copy =
    lang === "zh"
      ? {
          title: `近 ${clampedWeeks} 周活动热力图`,
          summary: `共 ${totalEvents} 条记录 · ${activeDays} 天活跃`,
          less: "少",
          more: "多",
          events: "次活动",
          auditLabel: "审计",
          draftLabel: "草稿",
          noActivity: "无记录",
        }
      : {
          title: `Activity (${clampedWeeks}w)`,
          summary: `${totalEvents} events · ${activeDays} active days`,
          less: "Less",
          more: "More",
          events: "events",
          auditLabel: "Audit",
          draftLabel: "Drafts",
          noActivity: "No activity",
        };

  const tooltipLeftPct = hovered
    ? ((leftPad + hovered.weekIdx * step + cellSize / 2) / svgWidth) * 100
    : 50;

  return (
    <div
      style={{
        background: TOKENS.bgCard,
        border: `1px solid ${TOKENS.borderSubtle}`,
        borderRadius: TOKENS.radiusLg,
        padding: 16,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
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
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke={TOKENS.accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          <span>{copy.title}</span>
        </div>

        <div
          style={{
            fontSize: 12,
            color: TOKENS.textMuted,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {copy.summary}
        </div>
      </div>

      <div
        style={{
          position: "relative",
          width: "100%",
          overflowX: "auto",
          paddingTop: 2,
          paddingBottom: 2,
        }}
        onMouseLeave={() => setHovered(null)}
      >
        <div style={{ position: "relative", display: "inline-block", minWidth: svgWidth }}>
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-label={`${copy.title}: ${copy.summary}`}
            style={{ display: "block" }}
          >
            {/* Month labels */}
            {monthLabels.map((m) => (
              <text
                key={`${m.weekIdx}-${m.label}`}
                x={leftPad + m.weekIdx * step}
                y={11}
                fontSize={10}
                fill={TOKENS.textMuted}
                style={{ userSelect: "none" }}
              >
                {m.label}
              </text>
            ))}

            {/* Weekday labels */}
            {weekdayLabels.map((wd) => (
              <text
                key={wd.row}
                x={0}
                y={topPad + wd.row * step + cellSize - 2}
                fontSize={10}
                fill={TOKENS.textMuted}
                style={{ userSelect: "none" }}
              >
                {wd.text}
              </text>
            ))}

            {/* Day cells */}
            {grid.map((col, wIdx) =>
              col.map((cell, dIdx) => {
                const x = leftPad + wIdx * step;
                const y = topPad + dIdx * step;
                const isHovered =
                  hovered?.weekIdx === wIdx && hovered?.dayIdx === dIdx;

                if (cell.future) {
                  return (
                    <rect
                      key={cell.key}
                      x={x}
                      y={y}
                      width={cellSize}
                      height={cellSize}
                      rx={3}
                      fill={TOKENS.bgSubtle}
                      fillOpacity={0.35}
                    />
                  );
                }

                return (
                  <g
                    key={cell.key}
                    onMouseEnter={() => setHovered({ cell, weekIdx: wIdx, dayIdx: dIdx })}
                    style={{ cursor: "pointer" }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={cellSize}
                      height={cellSize}
                      rx={3}
                      fill={TOKENS.bgSubtle}
                      stroke={isHovered ? TOKENS.textPrimary : TOKENS.borderSubtle}
                      strokeWidth={isHovered ? 1.2 : 0.75}
                    />
                    {cell.level > 0 && (
                      <rect
                        x={x}
                        y={y}
                        width={cellSize}
                        height={cellSize}
                        rx={3}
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

          {hovered && (
            <div
              role="tooltip"
              style={{
                position: "absolute",
                left: `${Math.max(12, Math.min(88, tooltipLeftPct))}%`,
                top: Math.max(0, topPad + hovered.dayIdx * step - 46),
                transform: "translateX(-50%)",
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
                {formatTooltipDate(hovered.cell.date, lang)}
              </div>
              <div style={{ color: TOKENS.textSecondary }}>
                {hovered.cell.total === 0 ? (
                  copy.noActivity
                ) : (
                  <>
                    <strong>{hovered.cell.total}</strong> {copy.events} ({copy.auditLabel}{" "}
                    {hovered.cell.auditCount} · {copy.draftLabel} {hovered.cell.draftCount})
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 6,
          fontSize: 11,
          color: TOKENS.textMuted,
        }}
      >
        <span>{copy.less}</span>
        {([0, 1, 2, 3, 4] as const).map((lvl) => (
          <svg key={lvl} width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
            <rect
              x="0.5"
              y="0.5"
              width="10"
              height="10"
              rx="2.5"
              fill={TOKENS.bgSubtle}
              stroke={TOKENS.borderSubtle}
              strokeWidth="0.75"
            />
            {lvl > 0 && (
              <rect
                x="0.5"
                y="0.5"
                width="10"
                height="10"
                rx="2.5"
                fill={TOKENS.accent}
                fillOpacity={LEVEL_OPACITY[lvl]}
              />
            )}
          </svg>
        ))}
        <span>{copy.more}</span>
      </div>
    </div>
  );
}

export default ActivityHeatmap;

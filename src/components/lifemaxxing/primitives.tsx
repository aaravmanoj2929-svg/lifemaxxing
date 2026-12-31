import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { domainImageUrl } from "@/lib/domains";
import { keyToDate, type DayStat } from "@/lib/engine";
import { AppIcon } from "@/lib/icons";
import { useProfile } from "@/lib/store";
import { themes } from "@/lib/themes";
import type { Activity, Density, Domain } from "@/lib/types";
import { effortName, minutesText } from "@/lib/words";

export function useThemeStyle() {
  const p = useProfile();
  return themes[p.prefs.theme];
}

export function DomainArt({
  domain,
  className = "",
  rounded = "rounded-2xl",
}: {
  domain: Domain;
  className?: string;
  rounded?: string;
}) {
  const img = domainImageUrl(domain.id);
  if (img) {
    return (
      <div className={`relative overflow-hidden bg-secondary ${rounded} ${className}`}>
        <img src={img} alt={domain.name} loading="lazy" className="h-full w-full object-cover" />
      </div>
    );
  }
  return (
    <div
      className={`flex items-center justify-center bg-secondary text-primary ${rounded} ${className}`}
    >
      <AppIcon name={domain.symbol} className="h-8 w-8" />
    </div>
  );
}

export function SectionTitle({
  children,
  action,
}: {
  children: ReactNode;
  action?: { label: string; to?: string; onClick?: () => void };
}) {
  const { caps } = useThemeStyle();
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      {caps ? (
        <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {children}
        </h2>
      ) : (
        <h2 className="lm-display text-[22px] leading-tight text-foreground">{children}</h2>
      )}
      {action ? (
        action.to ? (
          <Link
            to={action.to}
            className="text-sm font-medium text-primary transition-opacity hover:opacity-75"
          >
            {action.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={action.onClick}
            className="text-sm font-medium text-primary transition-opacity hover:opacity-75"
          >
            {action.label}
          </button>
        )
      ) : null}
    </div>
  );
}

export function Group({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card ${className}`}
    >
      {children}
    </div>
  );
}

export function GroupRow({
  icon,
  title,
  detail,
  value,
  selected,
  destructive,
  onClick,
  to,
}: {
  icon?: string | undefined;
  title: string;
  detail?: string | undefined;
  value?: string | undefined;
  selected?: boolean | undefined;
  destructive?: boolean | undefined;
  onClick?: (() => void) | undefined;
  to?: string | undefined;
}) {
  const content = (
    <div className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/50">
      {icon ? (
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary ${
            destructive ? "text-destructive" : "text-primary"
          }`}
        >
          <AppIcon name={icon} className="h-[18px] w-[18px]" />
        </div>
      ) : null}
      <div className="min-w-0 flex-1">
        <div
          className={`text-[15px] font-medium leading-snug ${destructive ? "text-destructive" : "text-foreground"}`}
        >
          {title}
        </div>
        {detail ? <div className="mt-0.5 text-[13px] text-muted-foreground">{detail}</div> : null}
      </div>
      {value ? <span className="shrink-0 text-sm text-muted-foreground">{value}</span> : null}
      {selected ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <AppIcon name="checkmark" className="h-3.5 w-3.5" />
        </span>
      ) : to || onClick ? (
        <AppIcon name="chevron.right" className="h-4 w-4 shrink-0 text-muted-foreground/70" />
      ) : null}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block w-full">
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className="block w-full cursor-pointer">
      {content}
    </button>
  );
}

export function PrimaryButton({
  label,
  icon,
  disabled,
  onClick,
  to,
  className = "",
}: {
  label: string;
  icon?: string;
  disabled?: boolean;
  onClick?: () => void;
  to?: string;
  className?: string;
}) {
  const base = `inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-[15px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${className}`;
  const inner = (
    <>
      {icon ? <AppIcon name={icon} className="h-4 w-4" /> : null}
      <span>{label}</span>
    </>
  );
  if (to && !disabled) {
    return (
      <Link to={to} className={base}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={base}>
      {inner}
    </button>
  );
}

export function QuietButton({
  label,
  icon,
  destructive,
  onClick,
  to,
  className = "",
}: {
  label: string;
  icon?: string;
  destructive?: boolean;
  onClick?: () => void;
  to?: string;
  className?: string;
}) {
  const base = `inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-80 cursor-pointer ${
    destructive ? "text-destructive" : "text-foreground"
  } ${className}`;
  const inner = (
    <>
      {icon ? <AppIcon name={icon} className="h-4 w-4" /> : null}
      <span>{label}</span>
    </>
  );
  if (to) {
    return (
      <Link to={to} className={base}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={base}>
      {inner}
    </button>
  );
}

export function Chip({
  label,
  icon,
  selected,
  onClick,
}: {
  label: string;
  icon?: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:bg-secondary"
      }`}
    >
      {icon ? <AppIcon name={icon} className="h-3.5 w-3.5" /> : null}
      <span>{label}</span>
    </button>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex rounded-xl bg-secondary p-1">
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`min-h-[36px] flex-1 rounded-lg px-3 text-sm font-medium transition-all cursor-pointer ${
              on
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function ToggleRow({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
    >
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium text-foreground">{label}</div>
        {detail ? <div className="mt-0.5 text-[13px] text-muted-foreground">{detail}</div> : null}
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          value ? "bg-primary" : "bg-border"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-card shadow transition-transform ${
            value ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  detail,
  minLabel,
  maxLabel,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  detail?: string;
  minLabel?: string;
  maxLabel?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-medium text-foreground">{label}</span>
        <span className="tabular text-sm font-semibold text-primary">
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="lm-slider"
      />
      {minLabel || maxLabel ? (
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      ) : null}
      {detail ? <p className="text-[13px] text-muted-foreground">{detail}</p> : null}
    </div>
  );
}

export function Meter({
  label,
  value,
  max,
  valueText,
}: {
  label: string;
  value: number;
  max: number;
  valueText?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        {valueText ? <span className="tabular text-muted-foreground">{valueText}</span> : null}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function ProgressRing({
  progress,
  size = 112,
  stroke = 9,
  label,
  caption,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  label: string;
  caption?: string;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, progress));
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--secondary)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          fill="none"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="lm-display tabular text-2xl leading-none text-foreground">{label}</span>
        {caption ? <span className="mt-1 text-xs text-muted-foreground">{caption}</span> : null}
      </div>
    </div>
  );
}

const weekLetters = ["M", "T", "W", "T", "F", "S", "S"];

export function WeekChart({
  stats,
  today,
  target,
  density,
  height = 96,
}: {
  stats: DayStat[];
  today: string;
  target: number;
  density: Density;
  height?: number;
}) {
  const { week } = useThemeStyle();
  const peak = Math.max(30, ...stats.map((s) => s.minutes));
  const active = stats.filter((s) => s.count > 0).length;
  const sessions = stats.reduce((s, d) => s + d.count, 0);
  const minutes = stats.reduce((s, d) => s + d.minutes, 0);
  const future = (s: DayStat) => keyToDate(s.key) > keyToDate(today);

  const label = (i: number, s: DayStat) => (
    <span
      className={`text-center text-xs ${
        s.key === today ? "font-bold text-foreground" : "text-muted-foreground"
      }`}
    >
      {weekLetters[i]}
    </span>
  );
  const num = (s: DayStat) =>
    density === "data" ? (
      <span className="tabular text-center text-[11px] text-muted-foreground">
        {s.minutes || ""}
      </span>
    ) : null;

  let body: ReactNode;
  if (week === "ring") {
    body = (
      <div className="flex items-center gap-5">
        <ProgressRing
          progress={sessions / Math.max(1, target)}
          size={height + 20}
          label={String(sessions)}
          caption={`of ${target}`}
        />
        <div className="flex flex-1 justify-between">
          {stats.map((s, i) => (
            <div key={s.key} className="flex flex-col items-center gap-1.5">
              {num(s)}
              <span
                className={`h-3 w-3 rounded-full ${s.count ? "bg-primary" : "bg-secondary"} ${
                  future(s) ? "opacity-50" : ""
                }`}
              />
              {label(i, s)}
            </div>
          ))}
        </div>
      </div>
    );
  } else if (week === "mosaic") {
    body = (
      <div className="grid grid-cols-7 gap-1.5">
        {stats.map((s, i) => (
          <div key={s.key} className="flex flex-col gap-1.5">
            <div className="aspect-square overflow-hidden rounded-md bg-secondary">
              <div
                className="h-full w-full bg-primary transition-opacity"
                style={{ opacity: s.minutes ? 0.25 + 0.75 * Math.min(1, s.minutes / peak) : 0 }}
              />
            </div>
            {num(s)}
            {label(i, s)}
          </div>
        ))}
      </div>
    );
  } else if (week === "steps") {
    let run = 0;
    const total = Math.max(1, minutes);
    body = (
      <div className="grid grid-cols-7 items-end gap-1">
        {stats.map((s, i) => {
          run += s.minutes;
          const h = future(s) ? 3 : Math.max(3, (run / total) * height);
          return (
            <div key={s.key} className="flex flex-col gap-1.5">
              {num(s)}
              <div className="flex items-end" style={{ height }}>
                <div
                  className={`w-full rounded-t-sm transition-all ${s.count ? "bg-primary" : "bg-secondary"}`}
                  style={{ height: h }}
                />
              </div>
              {label(i, s)}
            </div>
          );
        })}
      </div>
    );
  } else if (week === "stones") {
    body = (
      <div className="grid grid-cols-7 items-end">
        {stats.map((s, i) => {
          const d = s.minutes ? 16 + 24 * Math.min(1, s.minutes / peak) : 10;
          return (
            <div key={s.key} className="flex flex-col items-center gap-1.5">
              {num(s)}
              <div className="flex h-11 items-end justify-center">
                <div
                  className={`rounded-full transition-all ${s.minutes ? "bg-primary" : "bg-secondary"}`}
                  style={{ width: d, height: d * 0.82 }}
                />
              </div>
              {label(i, s)}
            </div>
          );
        })}
      </div>
    );
  } else {
    body = (
      <div className="grid grid-cols-7 gap-2.5">
        {stats.map((s, i) => (
          <div key={s.key} className="flex flex-col gap-1.5">
            {num(s)}
            <div className="flex items-end border-b border-border" style={{ height }}>
              <div
                className="w-full rounded-t-sm bg-primary transition-all"
                style={{ height: s.minutes ? Math.max(4, (s.minutes / peak) * height) : 0 }}
              />
            </div>
            {label(i, s)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {body}
      {density !== "minimal" && week !== "ring" ? (
        <p className="text-sm text-muted-foreground">
          {sessions} of {target} sessions, {minutes} min
        </p>
      ) : null}
      {density !== "minimal" && week === "ring" ? (
        <p className="text-sm text-muted-foreground">
          {minutes} min across {active} days
        </p>
      ) : null}
    </div>
  );
}

export function QuestRow({
  activity,
  done,
  onToggle,
  strong,
  picture,
  note,
  trailing,
}: {
  activity: Activity;
  done?: boolean | undefined;
  onToggle?: (() => void) | undefined;
  strong?: boolean | undefined;
  picture?: boolean | undefined;
  note?: string | undefined;
  trailing?: string | undefined;
}) {
  const img = domainImageUrl(activity.domain);
  return (
    <div className="flex min-h-[60px] items-center gap-3 py-3">
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-label={done ? `Mark ${activity.title} not done` : `Mark ${activity.title} done`}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors cursor-pointer ${
            done
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-transparent hover:border-primary"
          }`}
        >
          <AppIcon name="checkmark" className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {picture && img ? (
        <Link
          to="/activity/$id"
          params={{ id: activity.id }}
          className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-secondary"
        >
          <img src={img} alt="" className="h-full w-full object-cover" />
        </Link>
      ) : null}
      <Link
        to="/activity/$id"
        params={{ id: activity.id }}
        className="min-w-0 flex-1 transition-opacity hover:opacity-75"
      >
        <div
          className={`text-[15px] leading-snug ${
            done
              ? "text-muted-foreground line-through"
              : strong
                ? "font-semibold text-foreground"
                : "font-medium text-foreground"
          }`}
        >
          {activity.title}
        </div>
        <div className="mt-0.5 text-[13px] text-muted-foreground">
          {note ?? `${minutesText(activity.minutes)} · ${effortName[activity.effort]}`}
        </div>
      </Link>
      {trailing ? (
        <span className="tabular shrink-0 text-xs text-muted-foreground">{trailing}</span>
      ) : (
        <Link
          to="/activity/$id"
          params={{ id: activity.id }}
          aria-label={`Open ${activity.title}`}
          className="shrink-0 p-1 text-muted-foreground/60 hover:text-foreground"
        >
          <AppIcon name="chevron.right" className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export function PageHeader({
  title,
  backTo,
  backLabel = "Back",
  right,
}: {
  title?: string;
  backTo?: string;
  backLabel?: string;
  right?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-20 -mx-5 mb-4 flex items-center justify-between gap-3 px-5 py-3 backdrop-blur-md">
      {backTo ? (
        <Link
          to={backTo}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-card/80 px-3 text-sm font-medium text-primary shadow-sm ring-1 ring-border transition-opacity hover:opacity-80"
        >
          <AppIcon name="chevron.left" className="h-4 w-4" />
          <span>{backLabel}</span>
        </Link>
      ) : (
        <div />
      )}
      {title ? (
        <h1 className="truncate text-sm font-semibold text-foreground">{title}</h1>
      ) : (
        <div />
      )}
      <div className="flex min-w-[60px] justify-end">{right}</div>
    </header>
  );
}

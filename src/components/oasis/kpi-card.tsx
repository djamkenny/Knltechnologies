import { Area, AreaChart, Bar, BarChart, Cell, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  value: string;
  delta: string;
  deltaPositive?: boolean;
  caption: string;
  series: number[];
  variant?: "line" | "bars";
  accent?: "tier1" | "tier2" | "tier3";
}

const stroke: Record<string, string> = {
  tier1: "var(--tier1)",
  tier2: "var(--tier2)",
  tier3: "var(--tier3)",
};

export function KpiCard({
  label,
  value,
  delta,
  deltaPositive = true,
  caption,
  series,
  variant = "line",
  accent = "tier1",
}: Props) {
  const data = series.map((v, i) => ({ i, v }));
  const color = stroke[accent];

  return (
    <div className="group relative flex flex-col justify-between gap-6 border-border p-5 transition-colors hover:bg-card/40 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
        <span
          className={cn(
            "tabular text-[11px] font-medium",
            deltaPositive ? "text-tier1" : "text-tier2",
          )}
        >
          {delta}
        </span>
      </div>

      <div className="flex items-end justify-between gap-6">
        <div className="space-y-1">
          <p className="tabular text-[34px] font-semibold leading-none tracking-tight text-foreground">
            {value}
          </p>
          <p className="text-xs text-muted-foreground">{caption}</p>
        </div>

        <div className="h-14 w-[45%] min-w-28 opacity-90">
          <ResponsiveContainer width="100%" height="100%">
            {variant === "line" ? (
              <AreaChart data={data} margin={{ top: 4, bottom: 0, left: 0, right: 0 }}>
                <defs>
                  <linearGradient id={`fill-${label.replace(/\s/g, "")}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={color}
                  strokeWidth={1.5}
                  fill={`url(#fill-${label.replace(/\s/g, "")})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            ) : (
              <BarChart data={data} margin={{ top: 4, bottom: 0, left: 0, right: 0 }} barCategoryGap={3}>
                <Bar dataKey="v" radius={0} isAnimationActive={false}>
                  {data.map((d, i) => (
                    <Cell
                      key={i}
                      fill={color}
                      fillOpacity={i >= data.length - 3 ? 0.95 : 0.3}
                    />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

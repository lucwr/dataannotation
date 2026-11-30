"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatSignedUSD, formatUSD, formatUSDTick } from "@/lib/money";
import type { MonthBucket } from "@/lib/queries";

// --chart-income / --chart-expense are defined per theme in globals.css
// (categorical slots 1 blue and 2 orange, validated for CVD separation in both themes).
const chartConfig = {
  income: { label: "Income", color: "var(--chart-income)" },
  expense: { label: "Expenses", color: "var(--chart-expense)" },
} satisfies ChartConfig;

type Row = MonthBucket & { income: number; expense: number };

export function CashflowChart({ data }: { data: MonthBucket[] }) {
  const rows: Row[] = data.map((d) => ({ ...d, income: d.incomeCents / 100, expense: d.expenseCents / 100 }));
  const maxCents = Math.max(0, ...data.map((d) => Math.max(d.incomeCents, d.expenseCents)));
  const empty = maxCents === 0;

  return (
    <Tabs defaultValue="chart" className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Legend />
        <TabsList aria-label="View">
          <TabsTrigger value="chart">Chart</TabsTrigger>
          <TabsTrigger value="table">Table</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="chart">
        <div className="relative">
          <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
            <BarChart data={rows} barGap={2} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} accessibilityLayer>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                tickMargin={8}
                minTickGap={4}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={68}
                allowDecimals={false}
                tickFormatter={(v: number) => formatUSDTick(v * 100, maxCents)}
                domain={empty ? [0, 100] : [0, "auto"]}
              />
              <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<CashflowTooltip />} />
              <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} maxBarSize={24} />
              <Bar dataKey="expense" fill="var(--color-expense)" radius={[4, 4, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ChartContainer>
          {empty ? (
            <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
              No transactions in the last 12 months yet
            </p>
          ) : null}
        </div>
      </TabsContent>

      <TabsContent value="table">
        <div className="max-h-72 overflow-y-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Income</TableHead>
                <TableHead className="text-right">Expenses</TableHead>
                <TableHead className="text-right">Net</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {[...data].reverse().map((d) => (
                <TableRow key={d.key}>
                  <TableCell>{d.fullLabel}</TableCell>
                  <TableCell className="text-right">{formatUSD(d.incomeCents)}</TableCell>
                  <TableCell className="text-right">{formatUSD(d.expenseCents)}</TableCell>
                  <TableCell className="text-right font-medium">{formatSignedUSD(d.netCents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </TabsContent>
    </Tabs>
  );
}

function Legend() {
  return (
    <div className="flex items-center gap-4 text-sm text-muted-foreground" aria-hidden>
      {(["income", "expense"] as const).map((key) => (
        <span key={key} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: chartConfig[key].color }} />
          {chartConfig[key].label}
        </span>
      ))}
    </div>
  );
}

function CashflowTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Row }> }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="min-w-44 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1.5 font-medium">{row.fullLabel}</p>
      <div className="grid gap-1 tabular-nums">
        <TooltipRow swatch="var(--color-income)" label="Income" value={formatUSD(row.incomeCents)} />
        <TooltipRow swatch="var(--color-expense)" label="Expenses" value={formatUSD(row.expenseCents)} />
        <div className="mt-0.5 flex justify-between gap-4 border-t pt-1 font-medium">
          <span>Net</span>
          <span>{formatSignedUSD(row.netCents)}</span>
        </div>
      </div>
    </div>
  );
}

function TooltipRow({ swatch, label, value }: { swatch: string; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <span className="size-2 rounded-[2px]" style={{ background: swatch }} />
        {label}
      </span>
      <span>{value}</span>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

type Report = {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  chart?: { label: string; value: number }[];
  chartTitle?: string;
};

const reportOptions = [
  { value: "headcount", label: "Headcount by Department", monthly: false },
  { value: "attendance", label: "Attendance Summary", monthly: true },
  { value: "leaves", label: "Leave Report", monthly: true },
  { value: "payroll", label: "Payroll Summary", monthly: true },
  { value: "accommodation", label: "Accommodation Occupancy", monthly: false },
  { value: "schedule", label: "Employee Schedule", monthly: false },
  { value: "payroll-cost", label: "Payroll Cost (Department / Location)", monthly: true },
  { value: "attendance-analysis", label: "Attendance Analysis (Late / Overtime)", monthly: true },
  { value: "attendance-trend", label: "Attendance Trend (6 months)", monthly: true },
  { value: "leave-utilisation", label: "Leave Utilisation by Department", monthly: true },
  { value: "headcount-analytics", label: "Headcount Analytics", monthly: true },
];

const inputClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500";

function currentMonthIST() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 7);
}

export default function ReportsPage() {
  const [type, setType] = useState("headcount");
  const [month, setMonth] = useState(currentMonthIST);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const monthly = reportOptions.find((o) => o.value === type)?.monthly ?? false;
  const query = `type=${type}&month=${month}`;

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        setLoading(true);
        setError("");
        const response = await fetch(`/api/reports?type=${type}&month=${month}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load report.");
        if (!cancelled) setReport(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [type, month]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="mt-1 text-sm text-slate-500">
            View reports and download them as CSV for Excel.
          </p>
        </header>

        <section className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span className="block">Report</span>
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {reportOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>

          {monthly && (
            <label className="space-y-1 text-sm font-medium text-slate-700">
              <span className="block">Month</span>
              <input
                type="month"
                value={month}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
                className={inputClass}
              />
            </label>
          )}

          <a
            href={`/api/reports?${query}&format=csv`}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Download CSV
          </a>
        </section>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {report?.chart && report.chart.length > 0 && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">{report.chartTitle}</h2>
            <div className="space-y-2">
              {(() => {
                const max = Math.max(...report.chart.map((c) => c.value), 1);
                return report.chart.map((c) => (
                  <div key={c.label} className="flex items-center gap-3 text-sm">
                    <span className="w-40 shrink-0 truncate text-slate-600">{c.label}</span>
                    <div className="h-4 flex-1 rounded bg-slate-100">
                      <div className="h-4 rounded bg-blue-600" style={{ width: `${(c.value / max) * 100}%` }} />
                    </div>
                    <span className="w-20 text-right font-medium text-slate-800">{c.value.toLocaleString("en-IN")}</span>
                  </div>
                ));
              })()}
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">{report?.title ?? "Report"}</h2>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading report...</p>
          ) : !report || report.rows.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No data for this report.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    {report.columns.map((c) => (
                      <th key={c} className="whitespace-nowrap px-5 py-3">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((cell, j) => (
                        <td key={j} className="px-5 py-3 text-slate-700">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

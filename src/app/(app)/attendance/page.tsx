"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Status = "PRESENT" | "ABSENT" | "HALF_DAY";
type Row = {
  id: string;
  employeeCode: string;
  name: string;
  department: string;
  joined: string;
  left: string | null;
  days: Record<string, Status>;
};
type Register = { month: string; daysInMonth: number; today: string; employees: Row[] };

const ORDER: (Status | null)[] = [null, "PRESENT", "ABSENT", "HALF_DAY"];
const LABEL: Record<Status, string> = { PRESENT: "P", ABSENT: "A", HALF_DAY: "H" };
const STYLE: Record<Status, string> = {
  PRESENT: "bg-emerald-100 text-emerald-800",
  ABSENT: "bg-red-100 text-red-700 font-bold",
  HALF_DAY: "bg-amber-100 text-amber-800",
};
const istMonth = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 7);

export default function AttendanceRegisterPage() {
  const [month, setMonth] = useState(istMonth);
  const [data, setData] = useState<Register | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [bulkDate, setBulkDate] = useState(() => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10));
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/attendance/register?month=${month}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || "Unable to load register.");
        if (!cancelled) setData(body);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [month, tick]);

  async function post(url: string, body: unknown) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(json.error || "Request failed.");
    return json;
  }

  async function toggle(row: Row, date: string) {
    if (!data) return;
    const current = row.days[date] ?? null;
    const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
    setError("");
    setNotice("");
    // Update the screen straight away; undo if saving fails.
    const apply = (value: Status | null) =>
      setData((d) =>
        d && {
          ...d,
          employees: d.employees.map((e) => {
            if (e.id !== row.id) return e;
            const days = { ...e.days };
            if (value) days[date] = value;
            else delete days[date];
            return { ...e, days };
          }),
        }
      );
    apply(next);
    try {
      await post("/api/attendance/register", { employeeId: row.id, date, status: next });
    } catch (e) {
      apply(current);
      setError(e instanceof Error ? e.message : "Could not save.");
    }
  }

  async function markAll() {
    setError("");
    setNotice("");
    try {
      const res = await post("/api/attendance/register/bulk", { date: bulkDate });
      setNotice(`${res.marked} employee(s) marked present on ${bulkDate}. Now click A for the absentees.`);
      setTick((t) => t + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not mark.");
    }
  }

  const days = data ? Array.from({ length: data.daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`) : [];
  const count = (row: Row, s: Status) => Object.values(row.days).filter((v) => v === s).length;

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-full space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Attendance Register</h1>
            <p className="mt-1 text-sm text-slate-500">Click a box to mark: blank → P (present) → A (absent) → H (half day) → blank. Saved instantly.</p>
          </div>
          <Link href="/attendance/daily" className="text-sm text-blue-700 hover:underline">Detailed daily entry (with in/out times) →</Link>
        </header>

        <section className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <label className="font-medium text-slate-700">Month
            <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900" />
          </label>
          <label className="font-medium text-slate-700">Quick start for a day
            <input type="date" value={bulkDate} onChange={(e) => setBulkDate(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900" />
          </label>
          <button onClick={markAll} className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700">Mark everyone unmarked as Present</button>
          <span className="text-xs text-slate-500">Legend: <b className="text-emerald-700">P</b> present · <b className="text-red-700">A</b> absent · <b className="text-amber-700">H</b> half day</span>
        </section>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {!data ? (
            <p className="p-6 text-sm text-slate-500">Loading register...</p>
          ) : data.employees.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No employees for this month.</p>
          ) : (
            <table className="border-collapse text-center text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600">
                  <th className="sticky left-0 z-10 min-w-48 bg-slate-50 px-3 py-2 text-left">Name</th>
                  {days.map((d) => {
                    const sunday = new Date(`${d}T00:00:00Z`).getUTCDay() === 0;
                    return <th key={d} className={`w-8 min-w-8 px-0.5 py-2 ${sunday ? "text-red-500" : ""}`}>{Number(d.slice(8))}</th>;
                  })}
                  <th className="px-2 text-emerald-700">P</th>
                  <th className="px-2 text-red-700">A</th>
                  <th className="px-2 text-amber-700">H</th>
                </tr>
              </thead>
              <tbody>
                {data.employees.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left text-slate-800">
                      <div className="font-medium">{row.name}</div>
                      <div className="text-[10px] text-slate-400">{row.employeeCode} · {row.department}</div>
                    </td>
                    {days.map((d) => {
                      const status = row.days[d];
                      const outside = d < row.joined || (row.left !== null && d > row.left);
                      const future = d > data.today;
                      return (
                        <td key={d} className="p-0.5">
                          <button
                            disabled={outside || future}
                            onClick={() => toggle(row, d)}
                            title={`${row.name} · ${d}`}
                            className={`h-7 w-7 rounded ${status ? STYLE[status] : "bg-slate-50 text-slate-300 hover:bg-slate-200"} ${outside || future ? "cursor-not-allowed opacity-30" : ""}`}
                          >
                            {status ? LABEL[status] : outside ? "–" : ""}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-2 font-semibold text-emerald-700">{count(row, "PRESENT")}</td>
                    <td className="px-2 font-semibold text-red-700">{count(row, "ABSENT")}</td>
                    <td className="px-2 font-semibold text-amber-700">{count(row, "HALF_DAY")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}

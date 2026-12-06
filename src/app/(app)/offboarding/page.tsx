"use client";

import { useEffect, useState } from "react";

type Exit = {
  id: string;
  status: "IN_PROGRESS" | "SETTLED";
  employee: { id: string; employeeCode: string; name: string; department: string };
  resignationDate: string | null;
  lastWorkingDay: string;
  noticePeriodDays: number;
  noticeServedDays: number;
  reason: string | null;
  unusedLeaveDays: number;
  otherAdditions: number;
  otherDeductions: number;
  remarks: string | null;
  pendingSalary: number;
  leaveEncashment: number;
  noticeRecovery: number;
  netSettlement: number;
  perDay: number | null;
  pendingAssets: { id: string; label: string }[];
};
type Emp = { id: string; employeeCode: string; firstName: string; lastName: string; status: string };

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500";
const btn = "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50";
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export default function OffboardingPage() {
  const [exits, setExits] = useState<Exit[]>([]);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [start, setStart] = useState({ employeeId: "", resignationDate: today(), lastWorkingDay: "", noticePeriodDays: "30", noticeServedDays: "0", reason: "" });
  const [edit, setEdit] = useState<Record<string, Record<string, string>>>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/offboarding"), fetch("/api/employees")])
      .then(async ([a, b]) => {
        const exitData = await a.json();
        const empData = await b.json();
        if (!a.ok) throw new Error(exitData.error || "Unable to load exits.");
        if (cancelled) return;
        setExits(exitData);
        setEmployees(Array.isArray(empData) ? empData.filter((x: Emp) => x.status === "ACTIVE") : []);
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [tick]);

  async function send(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Request failed.");
      setTick((t) => t + 1);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const val = (x: Exit, key: keyof Exit & string) => edit[x.id]?.[key] ?? String(x[key] ?? "");
  const setVal = (x: Exit, key: string, v: string) => setEdit({ ...edit, [x.id]: { ...edit[x.id], [key]: v } });

  const payload = (x: Exit) => ({
    lastWorkingDay: val(x, "lastWorkingDay"),
    noticePeriodDays: Number(val(x, "noticePeriodDays")),
    noticeServedDays: Number(val(x, "noticeServedDays")),
    unusedLeaveDays: Number(val(x, "unusedLeaveDays")),
    otherAdditions: Number(val(x, "otherAdditions")),
    otherDeductions: Number(val(x, "otherDeductions")),
    remarks: val(x, "remarks"),
  });

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Offboarding and Final Settlement</h1>
          <p className="mt-1 text-sm text-slate-500">Handle resignations, return of assets and full-and-final payment.</p>
        </header>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await send("/api/offboarding", "POST", {
              ...start,
              noticePeriodDays: Number(start.noticePeriodDays),
              noticeServedDays: Number(start.noticeServedDays),
            });
            if (ok) setStart({ ...start, employeeId: "", lastWorkingDay: "", reason: "" });
          }}
          className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-3"
        >
          <h2 className="text-lg font-semibold text-slate-900 md:col-span-3">Start an exit</h2>
          <select required className={input} value={start.employeeId} onChange={(e) => setStart({ ...start, employeeId: e.target.value })}>
            <option value="">Select employee…</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.firstName} {e.lastName}</option>)}
          </select>
          <label className="text-xs text-slate-600">Resignation date<input type="date" className={input} value={start.resignationDate} onChange={(e) => setStart({ ...start, resignationDate: e.target.value })} /></label>
          <label className="text-xs text-slate-600">Last working day<input required type="date" className={input} value={start.lastWorkingDay} onChange={(e) => setStart({ ...start, lastWorkingDay: e.target.value })} /></label>
          <label className="text-xs text-slate-600">Notice period (days)<input type="number" min={0} className={input} value={start.noticePeriodDays} onChange={(e) => setStart({ ...start, noticePeriodDays: e.target.value })} /></label>
          <label className="text-xs text-slate-600">Notice served (days)<input type="number" min={0} className={input} value={start.noticeServedDays} onChange={(e) => setStart({ ...start, noticeServedDays: e.target.value })} /></label>
          <label className="text-xs text-slate-600">Reason<input className={input} value={start.reason} onChange={(e) => setStart({ ...start, reason: e.target.value })} /></label>
          <div><button disabled={busy} className={btn}>Start exit process</button></div>
        </form>

        {exits.length === 0 && <p className="text-sm text-slate-500">No exits in progress.</p>}

        {exits.map((x) => {
          const open = x.status === "IN_PROGRESS";
          return (
            <section key={x.id} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{x.employee.name} <span className="text-sm font-normal text-slate-500">{x.employee.employeeCode} · {x.employee.department}</span></h2>
                  <p className="text-sm text-slate-500">Resigned {x.resignationDate ?? "—"} · {x.reason || "no reason given"}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${open ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{open ? "In progress" : "Settled"}</span>
              </div>

              {open && (
                <div className="grid gap-3 md:grid-cols-4">
                  <label className="text-xs text-slate-600">Last working day<input type="date" className={input} value={val(x, "lastWorkingDay")} onChange={(e) => setVal(x, "lastWorkingDay", e.target.value)} /></label>
                  <label className="text-xs text-slate-600">Notice period (days)<input type="number" className={input} value={val(x, "noticePeriodDays")} onChange={(e) => setVal(x, "noticePeriodDays", e.target.value)} /></label>
                  <label className="text-xs text-slate-600">Notice served (days)<input type="number" className={input} value={val(x, "noticeServedDays")} onChange={(e) => setVal(x, "noticeServedDays", e.target.value)} /></label>
                  <label className="text-xs text-slate-600">Unused leave days (encash)<input type="number" step="0.5" className={input} value={val(x, "unusedLeaveDays")} onChange={(e) => setVal(x, "unusedLeaveDays", e.target.value)} /></label>
                  <label className="text-xs text-slate-600">Other additions (₹)<input type="number" className={input} value={val(x, "otherAdditions")} onChange={(e) => setVal(x, "otherAdditions", e.target.value)} /></label>
                  <label className="text-xs text-slate-600">Other deductions (₹)<input type="number" className={input} value={val(x, "otherDeductions")} onChange={(e) => setVal(x, "otherDeductions", e.target.value)} /></label>
                  <label className="text-xs text-slate-600 md:col-span-2">Remarks<input className={input} value={val(x, "remarks")} onChange={(e) => setVal(x, "remarks", e.target.value)} /></label>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-slate-800">Asset return checklist</h3>
                {x.pendingAssets.length === 0 ? (
                  <p className="text-sm text-emerald-700">✓ All assets returned.</p>
                ) : (
                  <ul className="list-disc pl-5 text-sm text-amber-800">
                    {x.pendingAssets.map((a) => <li key={a.id}>{a.label} — not returned (mark returned on the Assets page)</li>)}
                  </ul>
                )}
              </div>

              <table className="w-full max-w-md text-sm">
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr><td className="py-1">Pending salary (up to last day)</td><td className="text-right">{inr(x.pendingSalary)}</td></tr>
                  <tr><td className="py-1">Leave encashment</td><td className="text-right">{inr(x.leaveEncashment)}</td></tr>
                  <tr><td className="py-1">Other additions</td><td className="text-right">{inr(x.otherAdditions)}</td></tr>
                  <tr><td className="py-1">Notice-period recovery</td><td className="text-right text-red-700">− {inr(x.noticeRecovery)}</td></tr>
                  <tr><td className="py-1">Other deductions</td><td className="text-right text-red-700">− {inr(x.otherDeductions)}</td></tr>
                  <tr className="font-semibold text-slate-900"><td className="py-2">Net final settlement</td><td className="text-right">{inr(x.netSettlement)}</td></tr>
                </tbody>
              </table>
              {open && x.perDay !== null && <p className="text-xs text-slate-500">One day&apos;s pay = {inr(x.perDay)}. Pending salary is ₹0 if that month&apos;s payroll was already finalised or paid.</p>}

              {open && (
                <div className="flex flex-wrap gap-3">
                  <button disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-800" onClick={() => send(`/api/offboarding/${x.id}`, "PATCH", payload(x))}>Save and recalculate</button>
                  <button
                    disabled={busy || x.pendingAssets.length > 0}
                    className={btn}
                    onClick={() => confirm("Settle and mark this employee as left? This cannot be undone.") && send(`/api/offboarding/${x.id}`, "PATCH", { ...payload(x), action: "SETTLE" })}
                  >
                    Settle and complete exit
                  </button>
                  <button disabled={busy} className="text-sm text-red-600 hover:underline" onClick={() => confirm("Cancel this exit process?") && send(`/api/offboarding/${x.id}`, "DELETE")}>Cancel exit</button>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}

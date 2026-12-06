"use client";

import { useEffect, useState } from "react";

type Asset = {
  id: string;
  assetType: string;
  name: string;
  identifier: string | null;
  isActive: boolean;
  assignment: {
    id: string;
    assignedOn: string;
    employee: { id: string; employeeCode: string; name: string };
    flag: string | null;
  } | null;
};
type Emp = { id: string; employeeCode: string; firstName: string; lastName: string; status: string };

const TYPES = ["LAPTOP", "PHONE", "SIM", "UNIFORM", "ID_CARD", "KEY", "OTHER"];
const input = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500";
const btn = "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50";
const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("ALL");
  const [form, setForm] = useState({ assetType: "LAPTOP", name: "", identifier: "" });
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assign, setAssign] = useState({ employeeId: "", assignedOn: today(), notes: "" });

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/assets"), fetch("/api/employees")])
      .then(async ([a, e]) => {
        const assetData = await a.json();
        const empData = await e.json();
        if (!a.ok) throw new Error(assetData.error || "Unable to load assets.");
        if (cancelled) return;
        setAssets(assetData);
        setEmployees(Array.isArray(empData) ? empData.filter((x: Emp) => x.status === "ACTIVE") : []);
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [tick]);

  async function send(url: string, method: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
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

  const flagged = assets.filter((a) => a.assignment?.flag);
  const visible = assets.filter((a) => filter === "ALL" || a.assetType === filter);

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Assets and Inventory</h1>
          <p className="mt-1 text-sm text-slate-500">Track laptops, phones, SIMs, uniforms and who holds them.</p>
        </header>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        {flagged.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <b>{flagged.length} asset(s) need to be collected:</b>
            <ul className="mt-2 list-disc pl-5">
              {flagged.map((a) => (
                <li key={a.id}>{a.assetType} {a.name} — {a.assignment!.employee.name} ({a.assignment!.flag})</li>
              ))}
            </ul>
          </div>
        )}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send("/api/assets", "POST", form)) setForm({ ...form, name: "", identifier: "" });
          }}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-5"
        >
          <label className="text-sm font-medium text-slate-700">Type
            <select className={`${input} block`} value={form.assetType} onChange={(e) => setForm({ ...form, assetType: e.target.value })}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Name
            <input required className={`${input} block`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Dell Latitude 5420" />
          </label>
          <label className="text-sm font-medium text-slate-700">Serial / number
            <input className={`${input} block`} value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} placeholder="Serial no. / SIM no." />
          </label>
          <button disabled={busy} className={btn}>Add asset</button>
        </form>

        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-600">Show</span>
          <select className={input} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="ALL">All types</option>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>

        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-5 py-3">Type</th><th>Asset</th><th>Serial</th><th>Held by</th><th>Since</th><th className="pr-5 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {visible.length === 0 && <tr><td colSpan={6} className="px-5 py-6 text-slate-500">No assets yet.</td></tr>}
              {visible.map((a) => (
                <tr key={a.id} className={a.assignment?.flag ? "bg-amber-50" : ""}>
                  <td className="px-5 py-3 font-medium">{a.assetType}</td>
                  <td>{a.name}{!a.isActive && <span className="ml-2 text-xs text-slate-400">(retired)</span>}</td>
                  <td>{a.identifier ?? "—"}</td>
                  <td>
                    {a.assignment ? (
                      <>{a.assignment.employee.employeeCode} · {a.assignment.employee.name}{a.assignment.flag && <div className="text-xs font-medium text-amber-800">⚠ {a.assignment.flag}</div>}</>
                    ) : a.isActive ? <span className="text-emerald-700">In stock</span> : "—"}
                  </td>
                  <td>{a.assignment?.assignedOn ?? "—"}</td>
                  <td className="space-x-3 pr-5 text-right">
                    {a.assignment ? (
                      <button disabled={busy} className="text-blue-700 hover:underline" onClick={() => send(`/api/assets/assignments/${a.assignment!.id}`, "PATCH", { returnedOn: today() })}>Mark returned</button>
                    ) : a.isActive ? (
                      <>
                        <button className="text-blue-700 hover:underline" onClick={() => { setAssigning(a.id); setAssign({ employeeId: "", assignedOn: today(), notes: "" }); }}>Assign</button>
                        <button disabled={busy} className="text-slate-500 hover:underline" onClick={() => send(`/api/assets/${a.id}`, "PATCH", { isActive: false })}>Retire</button>
                      </>
                    ) : (
                      <button disabled={busy} className="text-slate-500 hover:underline" onClick={() => send(`/api/assets/${a.id}`, "PATCH", { isActive: true })}>Restore</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {assigning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await send("/api/assets/assignments", "POST", { assetId: assigning, ...assign })) setAssigning(null);
              }}
              className="w-full max-w-md space-y-4 rounded-xl bg-white p-6"
            >
              <h2 className="text-lg font-semibold text-slate-900">Assign asset</h2>
              <select required className={`${input} w-full`} value={assign.employeeId} onChange={(e) => setAssign({ ...assign, employeeId: e.target.value })}>
                <option value="">Select employee…</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.firstName} {e.lastName}</option>)}
              </select>
              <input type="date" required className={`${input} w-full`} value={assign.assignedOn} onChange={(e) => setAssign({ ...assign, assignedOn: e.target.value })} />
              <input className={`${input} w-full`} placeholder="Notes (optional)" value={assign.notes} onChange={(e) => setAssign({ ...assign, notes: e.target.value })} />
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setAssigning(null)} className="text-sm text-slate-600">Cancel</button>
                <button disabled={busy} className={btn}>Assign</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}

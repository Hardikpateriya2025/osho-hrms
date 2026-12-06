"use client";

import { useEffect, useState } from "react";

type Row = {
  id: string;
  token: string;
  status: "INVITED" | "SIGNED" | "COMPLETED";
  expired: boolean;
  expiresAt: string;
  submittedAt: string | null;
  signedName: string | null;
  signedAt: string | null;
  employee: { id: string; employeeCode: string; name: string; dateOfJoining: string; documents: number };
};
type Emp = { id: string; employeeCode: string; firstName: string; lastName: string };

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500";
const btn = "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50";

const TEMPLATE = `Dear {name},

We are pleased to offer you the position described below at Osho Himalayas.

Position: 
Department: 
Date of joining: 
Monthly salary: 

This offer is subject to submission of your identity and bank documents. Please read and sign this letter online before your first day.

Regards,
HR, Osho Himalayas`;

export default function OnboardingPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [employees, setEmployees] = useState<Emp[]>([]);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ employeeId: "", offerLetterTitle: "Offer Letter", offerLetterText: TEMPLATE, validDays: "14" });
  const [copied, setCopied] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/onboarding"), fetch("/api/employees")])
      .then(async ([a, b]) => {
        const data = await a.json();
        const emps = await b.json();
        if (!a.ok) throw new Error(data.error || "Unable to load onboarding.");
        if (cancelled) return;
        setRows(data);
        setEmployees(Array.isArray(emps) ? emps : []);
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

  const link = (token: string) => `${window.location.origin}/join/${token}`;
  const used = new Set(rows.map((r) => r.employee.id));
  const available = employees.filter((e) => !used.has(e.id));

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Digital Onboarding</h1>
          <p className="mt-1 text-sm text-slate-500">Create the employee first, then send them a private link to upload documents, add bank details and sign the offer letter online.</p>
        </header>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const name = employees.find((x) => x.id === form.employeeId);
            const ok = await send("/api/onboarding", "POST", {
              ...form,
              offerLetterText: form.offerLetterText.replace("{name}", name ? `${name.firstName} ${name.lastName}` : ""),
              validDays: Number(form.validDays),
            });
            if (ok) setForm({ ...form, employeeId: "" });
          }}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-lg font-semibold text-slate-900">New joining invite</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <select required className={input} value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
              <option value="">Select employee…</option>
              {available.map((e) => <option key={e.id} value={e.id}>{e.employeeCode} · {e.firstName} {e.lastName}</option>)}
            </select>
            <input className={input} value={form.offerLetterTitle} onChange={(e) => setForm({ ...form, offerLetterTitle: e.target.value })} placeholder="Title" />
            <input type="number" min={1} max={60} className={input} value={form.validDays} onChange={(e) => setForm({ ...form, validDays: e.target.value })} title="Link valid for (days)" />
          </div>
          <textarea required rows={10} className={input} value={form.offerLetterText} onChange={(e) => setForm({ ...form, offerLetterText: e.target.value })} />
          <button disabled={busy} className={btn}>Create invite link</button>
        </form>

        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-5 py-3">Employee</th><th>Joining</th><th>Status</th><th>Documents</th><th>Signed by</th><th className="pr-5 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-6 text-slate-500">No invites yet.</td></tr>}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3">{r.employee.employeeCode} · {r.employee.name}</td>
                  <td>{r.employee.dateOfJoining}</td>
                  <td>{r.expired ? <span className="text-red-600">Link expired</span> : r.status}</td>
                  <td>{r.employee.documents}</td>
                  <td>{r.signedName ? `${r.signedName} (${r.signedAt?.slice(0, 10)})` : "—"}</td>
                  <td className="space-x-3 pr-5 text-right">
                    <button className="text-blue-700 hover:underline" onClick={async () => { await navigator.clipboard.writeText(link(r.token)); setCopied(r.id); }}>{copied === r.id ? "Copied!" : "Copy link"}</button>
                    <a className="text-blue-700 hover:underline" href={`/employees/${r.employee.id}`}>Profile</a>
                    {r.status !== "COMPLETED" && <button disabled={busy} className="text-emerald-700 hover:underline" onClick={() => send(`/api/onboarding/${r.id}`, "PATCH")}>Mark complete</button>}
                    <button disabled={busy} className="text-red-600 hover:underline" onClick={() => confirm("Delete this invite? The link will stop working.") && send(`/api/onboarding/${r.id}`, "DELETE")}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}

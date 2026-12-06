"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type Person = { id: string; firstName: string; lastName: string; employeeCode: string };
type Profile = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  designation: string;
  status: string;
  dateOfJoining: string;
  dateOfLeaving: string | null;
  address: string | null;
  location: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  bankName: string | null;
  bankAccountHolder: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  reportingManagerId: string | null;
  department: { id: string; name: string };
  reportingManager: Person | null;
  directReports: Person[];
  salary: { monthlySalary: number } | null;
  employmentHistory: { id: string; effectiveDate: string; department: string; designation: string; reportingManager: string | null; note: string | null }[];
  salaryHistory: { id: string; monthlySalary: number; effectiveFrom: string; note: string | null }[];
  documents: { id: string; category: string; title: string; fileName: string; size: number; createdAt: string }[];
  assetAssignments: { id: string; assignedOn: string; returnedOn: string | null; asset: { assetType: string; name: string; identifier: string | null } }[];
  onboarding: { status: string } | null;
  offboarding: { status: string } | null;
  managers: Person[];
};

const CATEGORIES = [
  ["ID_PROOF", "ID proof (Aadhaar / PAN)"],
  ["BANK_PROOF", "Bank proof"],
  ["OFFER_LETTER", "Offer letter"],
  ["CONTRACT", "Contract"],
  ["CERTIFICATE", "Certificate"],
  ["APPRAISAL", "Appraisal"],
  ["OTHER", "Other"],
];

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500";
const card = "rounded-xl border border-slate-200 bg-white p-5";
const btn = "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50";
const day = (v: string) => v.slice(0, 10);
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function ProfileView() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState<Record<string, string>>({});
  const [salary, setSalary] = useState({ amount: "", from: "", note: "" });
  const [doc, setDoc] = useState({ category: "ID_PROOF", title: "" });

  const reload = () => setTick((t) => t + 1);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/employees/${id}/profile`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Unable to load profile.");
        if (cancelled) return;
        setProfile(data);
        setForm({
          location: data.location ?? "",
          address: data.address ?? "",
          emergencyContactName: data.emergencyContactName ?? "",
          emergencyContactPhone: data.emergencyContactPhone ?? "",
          emergencyContactRelation: data.emergencyContactRelation ?? "",
          bankName: data.bankName ?? "",
          bankAccountHolder: data.bankAccountHolder ?? "",
          bankAccountNumber: data.bankAccountNumber ?? "",
          bankIfsc: data.bankIfsc ?? "",
          reportingManagerId: data.reportingManagerId ?? "",
        });
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [id, tick]);

  async function call(fn: () => Promise<Response>, done: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await fn();
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Request failed.");
      setNotice(done);
      reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const { reportingManagerId, ...rest } = form;
    return call(
      () =>
        fetch(`/api/employees/${id}/profile`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...rest, reportingManagerId: reportingManagerId || null }),
        }),
      "Profile saved."
    );
  };

  const saveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await call(
      () =>
        fetch("/api/payroll/salaries", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: id,
            monthlySalary: Number(salary.amount),
            effectiveFrom: salary.from || undefined,
            note: salary.note || undefined,
          }),
        }),
      "Salary updated."
    );
    if (ok) setSalary({ amount: "", from: "", note: "" });
  };

  const upload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    fd.set("category", doc.category);
    fd.set("title", doc.title);
    const ok = await call(() => fetch(`/api/employees/${id}/documents`, { method: "POST", body: fd }), "Document uploaded.");
    if (ok) {
      formEl.reset();
      setDoc({ ...doc, title: "" });
    }
  };

  const removeDoc = (docId: string) => {
    if (!confirm("Delete this document?")) return;
    return call(() => fetch(`/api/documents/${docId}`, { method: "DELETE" }), "Document deleted.");
  };

  if (!profile) {
    return (
      <main className="min-h-screen bg-slate-50 p-8">
        {error ? <p className="text-red-700">{error}</p> : <p className="text-slate-500">Loading profile...</p>}
      </main>
    );
  }

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [key]: e.target.value });

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <Link href="/employees" className="text-sm text-slate-600 hover:underline">← Back to employees</Link>

        <header className={card}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{profile.firstName} {profile.lastName}</h1>
              <p className="text-sm text-slate-500">
                {profile.employeeCode} · {profile.designation} · {profile.department.name}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Joined {day(profile.dateOfJoining)}
                {profile.dateOfLeaving ? ` · Left ${day(profile.dateOfLeaving)}` : ""} · {profile.email || "no email"} · {profile.phone || "no phone"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className={`rounded-full px-3 py-1 font-medium ${profile.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}>{profile.status}</span>
              {profile.offboarding?.status === "IN_PROGRESS" && <span className="rounded-full bg-amber-100 px-3 py-1 font-medium text-amber-800">Resigning</span>}
            </div>
          </div>
        </header>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

        <form onSubmit={saveProfile} className={`${card} space-y-5`}>
          <h2 className="text-lg font-semibold text-slate-900">Personal, emergency and bank details</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Work location / cost centre
              <input className={input} value={form.location ?? ""} onChange={set("location")} placeholder="e.g. Rishikesh Ashram" />
            </label>
            <label className="text-sm font-medium text-slate-700">Reporting manager
              <select className={input} value={form.reportingManagerId ?? ""} onChange={set("reportingManagerId")}>
                <option value="">— None —</option>
                {profile.managers.map((m) => (
                  <option key={m.id} value={m.id}>{m.employeeCode} · {m.firstName} {m.lastName}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">Address
              <textarea className={input} rows={2} value={form.address ?? ""} onChange={set("address")} />
            </label>
            <label className="text-sm font-medium text-slate-700">Emergency contact name
              <input className={input} value={form.emergencyContactName ?? ""} onChange={set("emergencyContactName")} />
            </label>
            <label className="text-sm font-medium text-slate-700">Emergency contact phone
              <input className={input} value={form.emergencyContactPhone ?? ""} onChange={set("emergencyContactPhone")} />
            </label>
            <label className="text-sm font-medium text-slate-700">Relation
              <input className={input} value={form.emergencyContactRelation ?? ""} onChange={set("emergencyContactRelation")} />
            </label>
            <span />
            <label className="text-sm font-medium text-slate-700">Bank name
              <input className={input} value={form.bankName ?? ""} onChange={set("bankName")} />
            </label>
            <label className="text-sm font-medium text-slate-700">Account holder
              <input className={input} value={form.bankAccountHolder ?? ""} onChange={set("bankAccountHolder")} />
            </label>
            <label className="text-sm font-medium text-slate-700">Account number
              <input className={input} value={form.bankAccountNumber ?? ""} onChange={set("bankAccountNumber")} inputMode="numeric" />
            </label>
            <label className="text-sm font-medium text-slate-700">IFSC
              <input className={input} value={form.bankIfsc ?? ""} onChange={set("bankIfsc")} placeholder="SBIN0001234" />
            </label>
          </div>
          <button disabled={busy} className={btn}>Save details</button>
        </form>

        <section className={`${card} space-y-3`}>
          <h2 className="text-lg font-semibold text-slate-900">Reporting structure</h2>
          <p className="text-sm text-slate-700">
            Reports to: {profile.reportingManager ? (
              <Link className="font-medium text-blue-700 hover:underline" href={`/employees/${profile.reportingManager.id}`}>
                {profile.reportingManager.firstName} {profile.reportingManager.lastName}
              </Link>
            ) : "—"}
          </p>
          <p className="text-sm text-slate-700">
            Direct reports: {profile.directReports.length === 0 ? "—" : profile.directReports.map((p, i) => (
              <span key={p.id}>{i > 0 && ", "}<Link className="font-medium text-blue-700 hover:underline" href={`/employees/${p.id}`}>{p.firstName} {p.lastName}</Link></span>
            ))}
          </p>
        </section>

        <section className={`${card} space-y-4`}>
          <h2 className="text-lg font-semibold text-slate-900">Employment history</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2 pr-4">Date</th><th className="pr-4">Department</th><th className="pr-4">Designation</th><th className="pr-4">Manager</th><th>Note</th></tr></thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {profile.employmentHistory.length === 0 && <tr><td colSpan={5} className="py-3 text-slate-500">No history yet.</td></tr>}
                {profile.employmentHistory.map((h) => (
                  <tr key={h.id}><td className="py-2 pr-4">{day(h.effectiveDate)}</td><td className="pr-4">{h.department}</td><td className="pr-4">{h.designation}</td><td className="pr-4">{h.reportingManager ?? "—"}</td><td>{h.note ?? ""}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`${card} space-y-4`}>
          <h2 className="text-lg font-semibold text-slate-900">Salary and compensation history</h2>
          <p className="text-sm text-slate-600">Current salary: <b>{profile.salary ? inr(profile.salary.monthlySalary) : "Not set"}</b> per month</p>
          <form onSubmit={saveSalary} className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium text-slate-700">New monthly salary
              <input required type="number" min={1} className={input} value={salary.amount} onChange={(e) => setSalary({ ...salary, amount: e.target.value })} />
            </label>
            <label className="text-sm font-medium text-slate-700">Effective from
              <input type="date" className={input} value={salary.from} onChange={(e) => setSalary({ ...salary, from: e.target.value })} />
            </label>
            <label className="text-sm font-medium text-slate-700">Note
              <input className={input} value={salary.note} onChange={(e) => setSalary({ ...salary, note: e.target.value })} placeholder="e.g. Annual increment" />
            </label>
            <button disabled={busy} className={btn}>Update salary</button>
          </form>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Effective from</th><th>Monthly salary</th><th>Note</th></tr></thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {profile.salaryHistory.length === 0 && <tr><td colSpan={3} className="py-3 text-slate-500">No salary history yet.</td></tr>}
              {profile.salaryHistory.map((h) => (
                <tr key={h.id}><td className="py-2">{day(h.effectiveFrom)}</td><td>{inr(h.monthlySalary)}</td><td>{h.note ?? ""}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={`${card} space-y-4`}>
          <h2 className="text-lg font-semibold text-slate-900">Documents</h2>
          <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium text-slate-700">Type
              <select className={input} value={doc.category} onChange={(e) => setDoc({ ...doc, category: e.target.value })}>
                {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Title
              <input required className={input} value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} placeholder="e.g. Aadhaar card" />
            </label>
            <label className="text-sm font-medium text-slate-700">File (PDF/JPG/PNG, max 2 MB)
              <input required type="file" name="file" accept="application/pdf,image/jpeg,image/png" className="block text-sm text-slate-700" />
            </label>
            <button disabled={busy} className={btn}>Upload</button>
          </form>
          <ul className="divide-y divide-slate-100 text-sm">
            {profile.documents.length === 0 && <li className="py-3 text-slate-500">No documents uploaded.</li>}
            {profile.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-800"><b>{d.title}</b> <span className="text-slate-500">· {d.category} · {Math.round(d.size / 1024)} KB · {day(d.createdAt)}</span></span>
                <span className="flex gap-3">
                  <a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">View</a>
                  <button onClick={() => removeDoc(d.id)} className="text-red-600 hover:underline">Delete</button>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${card} space-y-3`}>
          <h2 className="text-lg font-semibold text-slate-900">Assets</h2>
          <ul className="divide-y divide-slate-100 text-sm text-slate-700">
            {profile.assetAssignments.length === 0 && <li className="py-3 text-slate-500">No assets assigned. Assign from the Assets page.</li>}
            {profile.assetAssignments.map((a) => (
              <li key={a.id} className="py-2">
                <b>{a.asset.assetType}</b> · {a.asset.name}{a.asset.identifier ? ` (${a.asset.identifier})` : ""} · given {day(a.assignedOn)} ·{" "}
                {a.returnedOn ? <span className="text-emerald-700">returned {day(a.returnedOn)}</span> : <span className="font-medium text-amber-700">with employee</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

export default function EmployeeProfilePage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-50 p-8 text-slate-500">Loading...</main>}>
      <ProfileView />
    </Suspense>
  );
}

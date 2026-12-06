"use client";

import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type Info = {
  status: string;
  name: string;
  designation: string;
  department: string;
  dateOfJoining: string;
  offerLetterTitle: string;
  offerLetterText: string;
  signedName: string | null;
  signedAt: string | null;
  details: Record<string, string>;
  documents: { id: string; category: string; title: string; fileName: string }[];
};

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500";
const btn = "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50";
const FIELDS: [string, string][] = [
  ["address", "Current address"],
  ["emergencyContactName", "Emergency contact name"],
  ["emergencyContactPhone", "Emergency contact phone"],
  ["emergencyContactRelation", "Relation"],
  ["bankName", "Bank name"],
  ["bankAccountHolder", "Account holder name"],
  ["bankAccountNumber", "Account number"],
  ["bankIfsc", "IFSC code"],
];

function JoinForm() {
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<Info | null>(null);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState("");
  const [fatal, setFatal] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [doc, setDoc] = useState({ category: "ID_PROOF", title: "" });
  const [sign, setSign] = useState({ fullName: "", agree: false });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/join/${token}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Link not valid.");
        if (cancelled) return;
        setInfo(data);
        setForm((f) => (Object.keys(f).length ? f : data.details));
      })
      .catch((e) => !cancelled && setFatal(e instanceof Error ? e.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
  }, [token, tick]);

  async function run(fn: () => Promise<Response>, done: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await fn();
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Request failed.");
      setNotice(done);
      setTick((t) => t + 1);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (fatal) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-semibold text-slate-900">Osho Himalayas</h1>
          <p className="mt-3 text-sm text-slate-600">{fatal}</p>
        </div>
      </main>
    );
  }
  if (!info) return <main className="min-h-screen bg-slate-50 p-8 text-slate-500">Loading...</main>;

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Osho Himalayas · Joining formalities</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Welcome, {info.name}</h1>
          <p className="text-sm text-slate-600">{info.designation} · {info.department} · joining {info.dateOfJoining}</p>
          <p className="mt-2 text-xs text-slate-500">Complete the 3 steps below before your first day. Your information is visible only to HR.</p>
        </header>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => fetch(`/api/join/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) }), "Details saved.");
          }}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2 className="text-lg font-semibold text-slate-900">1. Personal and bank details</h2>
          {FIELDS.map(([key, label]) => (
            <label key={key} className="block text-sm font-medium text-slate-700">{label}
              <input className={input} value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
          <button disabled={busy} className={btn}>Save details</button>
        </form>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">2. Upload documents</h2>
          <p className="text-sm text-slate-600">Aadhaar, PAN and a bank proof (cancelled cheque / passbook page). PDF, JPG or PNG, max 2 MB each.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const formEl = e.currentTarget;
              const fd = new FormData(formEl);
              fd.set("category", doc.category);
              fd.set("title", doc.title);
              if (await run(() => fetch(`/api/join/${token}/documents`, { method: "POST", body: fd }), "Document uploaded.")) {
                formEl.reset();
                setDoc({ ...doc, title: "" });
              }
            }}
            className="space-y-3"
          >
            <select className={input} value={doc.category} onChange={(e) => setDoc({ ...doc, category: e.target.value })}>
              <option value="ID_PROOF">ID proof (Aadhaar / PAN)</option>
              <option value="BANK_PROOF">Bank proof</option>
              <option value="CERTIFICATE">Certificate</option>
              <option value="OTHER">Other</option>
            </select>
            <input required className={input} placeholder="Title, e.g. Aadhaar card" value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} />
            <input required type="file" name="file" accept="application/pdf,image/jpeg,image/png" className="block text-sm text-slate-700" />
            <button disabled={busy} className={btn}>Upload</button>
          </form>
          <ul className="list-disc pl-5 text-sm text-slate-700">
            {info.documents.map((d) => <li key={d.id}>{d.title} <span className="text-slate-500">({d.fileName})</span></li>)}
            {info.documents.length === 0 && <li className="list-none text-slate-500">Nothing uploaded yet.</li>}
          </ul>
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">3. Read and sign your {info.offerLetterTitle}</h2>
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm text-slate-800">{info.offerLetterText}</pre>
          {info.signedAt ? (
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">✓ Signed by <b>{info.signedName}</b> on {info.signedAt.slice(0, 10)}. Thank you!</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => fetch(`/api/join/${token}/sign`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sign) }), "Offer letter signed.");
              }}
              className="space-y-3"
            >
              <input required className={input} placeholder="Type your full name as signature" value={sign.fullName} onChange={(e) => setSign({ ...sign, fullName: e.target.value })} />
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={sign.agree} onChange={(e) => setSign({ ...sign, agree: e.target.checked })} className="mt-1" />
                I have read and accept this offer letter. Typing my name above is my electronic signature.
              </label>
              <button disabled={busy || !sign.agree} className={btn}>Sign offer letter</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-50 p-8 text-slate-500">Loading...</main>}>
      <JoinForm />
    </Suspense>
  );
}

"use client";

import { useEffect, useState } from "react";

type Log = {
  id: string;
  adminName: string;
  action: string;
  entity: string;
  summary: string;
  createdAt: string;
};

type Response = {
  logs: Log[];
  total: number;
  page: number;
  pageSize: number;
  entities: string[];
};

const inputClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500";

export default function AuditPage() {
  const [data, setData] = useState<Response | null>(null);
  const [entity, setEntity] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        setLoading(true);
        setError("");
        const params = new URLSearchParams({ page: String(page) });
        if (entity) params.set("entity", entity);
        if (query) params.set("search", query);
        const response = await fetch(`/api/audit?${params}`);
        const json = await response.json();
        if (!response.ok) throw new Error(json.error || "Unable to load audit logs.");
        if (!cancelled) setData(json);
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
  }, [entity, query, page]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
          <p className="mt-1 text-sm text-slate-500">
            Who did what, and when. Visible to administrators only.
          </p>
        </header>

        <section className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            <span className="block">Entity</span>
            <select
              value={entity}
              onChange={(e) => { setEntity(e.target.value); setPage(1); }}
              className={inputClass}
            >
              <option value="">All</option>
              {data?.entities.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
          </label>

          <form
            onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPage(1); }}
            className="flex items-end gap-2"
          >
            <label className="space-y-1 text-sm font-medium text-slate-700">
              <span className="block">Search</span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Admin or description"
                className={inputClass}
              />
            </label>
            <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
              Search
            </button>
          </form>
        </section>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading logs...</p>
          ) : !data || data.logs.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No audit entries found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">When</th>
                    <th className="px-5 py-3">Admin</th>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">Entity</th>
                    <th className="px-5 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.logs.map((log) => (
                    <tr key={log.id} className="align-top">
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {new Date(log.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                      </td>
                      <td className="px-5 py-3 text-slate-900">{log.adminName}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{log.entity}</td>
                      <td className="px-5 py-3 text-slate-600">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data && data.total > data.pageSize && (
            <div className="flex items-center justify-between border-t border-slate-200 p-4 text-sm text-slate-600">
              <span>
                Page {page} of {totalPages} · {data.total} entries
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

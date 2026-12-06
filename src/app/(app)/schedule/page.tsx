"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  computeHours,
  formatHours,
  lunchLabel,
} from "@/features/schedule/schedule.calc";

type Column = { id: string; name: string };

type ApiRow = {
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    department: string;
    monthlySalary: number | null;
  };
  schedule: {
    inTime: string | null;
    outTime: string | null;
    lunchMinutes: number;
    extra: Record<string, string>;
  } | null;
};

type RowState = {
  inTime: string;
  outTime: string;
  lunch: string;
  extra: Record<string, string>;
  dirty: boolean;
};

const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-blue-500";

const money = (value: number | null) =>
  value === null
    ? "—"
    : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);

export default function SchedulePage() {
  const [columns, setColumns] = useState<Column[]>([]);
  const [rows, setRows] = useState<ApiRow[]>([]);
  const [state, setState] = useState<Record<string, RowState>>({});
  const [newColumn, setNewColumn] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/schedule");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load schedule.");

    setColumns(data.columns);
    setRows(data.rows);
    setState(
      Object.fromEntries(
        (data.rows as ApiRow[]).map((row) => [
          row.employee.id,
          {
            inTime: row.schedule?.inTime ?? "",
            outTime: row.schedule?.outTime ?? "",
            lunch: String(row.schedule?.lunchMinutes ?? 0),
            extra: row.schedule?.extra ?? {},
            dirty: false,
          },
        ])
      )
    );
  }, []);

  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [load]);

  function update(id: string, patch: Partial<RowState>) {
    setState((current) => ({
      ...current,
      [id]: { ...current[id], ...patch, dirty: true },
    }));
  }

  async function saveRow(id: string) {
    const row = state[id];
    setSavingId(id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/schedule/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inTime: row.inTime || null,
          outTime: row.outTime || null,
          lunchMinutes: Number(row.lunch) || 0,
          extra: row.extra,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save.");
      setState((current) => ({ ...current, [id]: { ...current[id], dirty: false } }));
      setNotice("Schedule saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSavingId("");
    }
  }

  async function addColumn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/schedule/columns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newColumn }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to add column.");
      setNewColumn("");
      // Keep unsaved edits: only refresh the column list.
      const refreshed = await fetch("/api/schedule");
      const json = await refreshed.json();
      if (refreshed.ok) setColumns(json.columns);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function removeColumn(column: Column) {
    if (!window.confirm(`Remove the "${column.name}" column? Saved values are kept hidden.`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/schedule/columns/${column.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to remove column.");
      setColumns((current) => current.filter((c) => c.id !== column.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-[96rem] space-y-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Schedule</h1>
          <p className="mt-1 text-sm text-slate-500">
            Daily working schedule for every employee. Hours are calculated from the in and out
            time, and lunch is removed for the final working hours.
          </p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}
        {notice && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Extra columns</h2>
          <p className="mt-1 text-sm text-slate-500">
            Need to track something else (for example Week Off, Phone or Remarks)? Add a column
            here and it appears in the table below.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {columns.length === 0 && (
              <span className="text-sm text-slate-400">No extra columns yet.</span>
            )}
            {columns.map((column) => (
              <span
                key={column.id}
                className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700"
              >
                {column.name}
                <button
                  onClick={() => removeColumn(column)}
                  disabled={busy}
                  aria-label={`Remove ${column.name}`}
                  className="text-slate-400 hover:text-red-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          <form onSubmit={addColumn} className="mt-4 flex max-w-md gap-2">
            <input
              required
              maxLength={40}
              value={newColumn}
              onChange={(e) => setNewColumn(e.target.value)}
              placeholder="New column name"
              className={inputClass}
            />
            <button
              type="submit"
              disabled={busy}
              className="shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              Add column
            </button>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading schedule...</p>
          ) : rows.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No active employees yet. Add employees first.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-3">S No.</th>
                    <th className="px-3 py-3">Name</th>
                    <th className="px-3 py-3">Department</th>
                    <th className="px-3 py-3">Salary</th>
                    <th className="px-3 py-3">In Timing</th>
                    <th className="px-3 py-3">Out Timing</th>
                    <th className="px-3 py-3">Lunch Timing</th>
                    <th className="px-3 py-3">Lunch (Hours)</th>
                    <th className="px-3 py-3">Total Hours (In to Out)</th>
                    <th className="px-3 py-3">Final Working Hours (Lunch cut)</th>
                    {columns.map((c) => (
                      <th key={c.id} className="px-3 py-3">{c.name}</th>
                    ))}
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, index) => {
                    const id = row.employee.id;
                    const s = state[id];
                    if (!s) return null;
                    const lunchMinutes = Number(s.lunch) || 0;
                    const hours = computeHours(s.inTime, s.outTime, lunchMinutes);

                    return (
                      <tr key={id} className="align-middle">
                        <td className="px-3 py-3 text-slate-500">{index + 1}</td>
                        <td className="px-3 py-3">
                          <p className="font-medium text-slate-900">{row.employee.name}</p>
                          <p className="text-xs text-slate-400">{row.employee.employeeCode}</p>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{row.employee.department}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                          {money(row.employee.monthlySalary)}
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="time"
                            value={s.inTime}
                            onChange={(e) => update(id, { inTime: e.target.value })}
                            className={`${inputClass} w-32`}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="time"
                            value={s.outTime}
                            onChange={(e) => update(id, { outTime: e.target.value })}
                            className={`${inputClass} w-32`}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={[0, 30, 60].includes(lunchMinutes) ? s.lunch : "custom"}
                            onChange={(e) =>
                              update(id, {
                                lunch: e.target.value === "custom" ? "45" : e.target.value,
                              })
                            }
                            className={`${inputClass} w-32`}
                          >
                            <option value="0">None (-)</option>
                            <option value="30">Half Hour</option>
                            <option value="60">1 Hour</option>
                            <option value="custom">Custom...</option>
                          </select>
                          {![0, 30, 60].includes(lunchMinutes) && (
                            <input
                              type="number"
                              min={0}
                              max={240}
                              value={s.lunch}
                              onChange={(e) => update(id, { lunch: e.target.value })}
                              className={`${inputClass} mt-1 w-32`}
                              placeholder="Minutes"
                            />
                          )}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          {(lunchMinutes / 60).toFixed(1)}
                          <span className="ml-1 text-xs text-slate-400">({lunchLabel(lunchMinutes)})</span>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{formatHours(hours.total)}</td>
                        <td className="px-3 py-3 font-semibold text-slate-900">{formatHours(hours.final)}</td>
                        {columns.map((c) => (
                          <td key={c.id} className="px-3 py-3">
                            <input
                              value={s.extra[c.id] ?? ""}
                              maxLength={200}
                              onChange={(e) =>
                                update(id, { extra: { ...s.extra, [c.id]: e.target.value } })
                              }
                              className={`${inputClass} min-w-32`}
                            />
                          </td>
                        ))}
                        <td className="px-3 py-3">
                          {s.dirty && (
                            <button
                              onClick={() => saveRow(id)}
                              disabled={savingId === id}
                              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                            >
                              {savingId === id ? "Saving..." : "Save"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

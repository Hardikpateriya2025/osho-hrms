"use client";

import { useCallback, useEffect, useState } from "react";

type PayrollRow = {
  id: string;
  month: string;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  holidaysTaken: number;
  payableDays: number;
  grossSalary: number;
  absenceDeduction: number;
  bonus: number;
  otherDeduction: number;
  netSalary: number;
  status: "DRAFT" | "FINALIZED" | "PAID";
  employee: {
    employeeCode: string;
    firstName: string;
    lastName: string;
    department: { name: string };
  };
};

type SalaryRow = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  department: { name: string };
  monthlySalary: number | null;
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500";

const statusClass: Record<PayrollRow["status"], string> = {
  DRAFT: "bg-amber-100 text-amber-800",
  FINALIZED: "bg-blue-100 text-blue-800",
  PAID: "bg-green-100 text-green-800",
};

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

function thisMonth() {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 7);
}

export default function PayrollPage() {
  const [month, setMonth] = useState(thisMonth);
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [salaries, setSalaries] = useState<SalaryRow[]>([]);
  const [edits, setEdits] = useState<Record<string, { bonus: string; other: string }>>({});
  const [salaryEdits, setSalaryEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const [payrollRes, salaryRes] = await Promise.all([
      fetch(`/api/payroll?month=${month}`),
      fetch("/api/payroll/salaries"),
    ]);
    const payroll = await payrollRes.json();
    const salary = await salaryRes.json();

    if (!payrollRes.ok) throw new Error(payroll.error || "Unable to load payroll.");
    if (!salaryRes.ok) throw new Error(salary.error || "Unable to load salaries.");

    setRows(payroll);
    setSalaries(salary);
    setEdits({});
    setSalaryEdits({});
  }, [month]);

  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        setError("");
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [load]);

  async function call(url: string, method: string, body: unknown, success?: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");
      if (success) setNotice(success);
      await load();
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    const data = await call("/api/payroll", "POST", { month });
    if (data) {
      setNotice(
        `Payroll generated: ${data.created} new, ${data.updated} refreshed, ${data.skipped} locked (finalized/paid).`
      );
    }
  }

  function saveAdjustments(row: PayrollRow) {
    const edit = edits[row.id];
    if (!edit) return;
    call(
      `/api/payroll/${row.id}`,
      "PATCH",
      { bonus: Number(edit.bonus || 0), otherDeduction: Number(edit.other || 0) },
      "Adjustments saved."
    );
  }

  function saveSalary(employee: SalaryRow) {
    const value = Number(salaryEdits[employee.id]);
    if (!Number.isFinite(value) || value < 0) {
      setError("Enter a valid salary.");
      return;
    }
    call(
      "/api/payroll/salaries",
      "PUT",
      { employeeId: employee.id, monthlySalary: value },
      "Salary saved."
    );
  }

  const totalNet = rows.reduce((sum, row) => sum + row.netSalary, 0);
  const totalGross = rows.reduce((sum, row) => sum + row.grossSalary, 0);
  const missingSalary = salaries.filter((s) => s.monthlySalary === null).length;

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Payroll</h1>
          <p className="mt-1 text-sm text-slate-500">
            Each employee gets 4 free holidays a month (absent days, half days = 0.5, and
            approved leave). From the 5th holiday onwards, one day&apos;s pay (salary ÷ days in
            the month) is deducted per holiday. Salaries are saved per employee below.
          </p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}
        {notice && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Employees on payroll", value: String(rows.length) },
            { label: "Total gross", value: money(totalGross) },
            { label: "Total net payable", value: money(totalNet) },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{item.value}</p>
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">Monthly Payroll</h2>
            <div className="flex items-end gap-3">
              <label className="text-sm font-medium text-slate-700">
                Month
                <input
                  type="month"
                  value={month}
                  onChange={(event) => event.target.value && setMonth(event.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <button
                onClick={generate}
                disabled={busy}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                Generate / Refresh
              </button>
            </div>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading payroll...</p>
          ) : rows.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No payroll for {month}. Set salaries below, then click Generate.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">P / H / A</th>
                    <th className="px-4 py-3">Holidays (4 free)</th>
                    <th className="px-4 py-3">Payable days</th>
                    <th className="px-4 py-3">Gross</th>
                    <th className="px-4 py-3">Absence ded.</th>
                    <th className="px-4 py-3">Bonus</th>
                    <th className="px-4 py-3">Other ded.</th>
                    <th className="px-4 py-3">Net</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => {
                    const edit = edits[row.id];
                    const draft = row.status === "DRAFT";
                    return (
                      <tr key={row.id} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {row.employee.firstName} {row.employee.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.employee.employeeCode} · {row.employee.department.name}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {row.presentDays} / {row.halfDays} / {row.absentDays}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {row.holidaysTaken}
                          {row.holidaysTaken > 4 && (
                            <span className="ml-1 text-xs font-medium text-red-600">
                              (+{row.holidaysTaken - 4} paid cut)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{row.payableDays}</td>
                        <td className="px-4 py-3 text-slate-600">{money(row.grossSalary)}</td>
                        <td className="px-4 py-3 text-slate-600">{money(row.absenceDeduction)}</td>
                        <td className="px-4 py-3">
                          {draft ? (
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={edit?.bonus ?? String(row.bonus)}
                              onChange={(e) =>
                                setEdits((c) => ({
                                  ...c,
                                  [row.id]: {
                                    bonus: e.target.value,
                                    other: c[row.id]?.other ?? String(row.otherDeduction),
                                  },
                                }))
                              }
                              className={`${inputClass} w-28`}
                            />
                          ) : (
                            money(row.bonus)
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {draft ? (
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={edit?.other ?? String(row.otherDeduction)}
                              onChange={(e) =>
                                setEdits((c) => ({
                                  ...c,
                                  [row.id]: {
                                    bonus: c[row.id]?.bonus ?? String(row.bonus),
                                    other: e.target.value,
                                  },
                                }))
                              }
                              className={`${inputClass} w-28`}
                            />
                          ) : (
                            money(row.otherDeduction)
                          )}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{money(row.netSalary)}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass[row.status]}`}>
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            {draft && edit && (
                              <button
                                onClick={() => saveAdjustments(row)}
                                disabled={busy}
                                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                              >
                                Save
                              </button>
                            )}
                            {draft && !edit && (
                              <button
                                onClick={() => call(`/api/payroll/${row.id}`, "PATCH", { status: "FINALIZED" })}
                                disabled={busy}
                                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                              >
                                Finalize
                              </button>
                            )}
                            {row.status === "FINALIZED" && (
                              <button
                                onClick={() => call(`/api/payroll/${row.id}`, "PATCH", { status: "PAID" })}
                                disabled={busy}
                                className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
                              >
                                Mark Paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">Salary Setup</h2>
            <p className="mt-1 text-sm text-slate-500">
              {missingSalary > 0
                ? `${missingSalary} active employee(s) have no salary yet and are skipped in payroll.`
                : "All active employees have a salary."}
            </p>
          </div>

          {salaries.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No active employees.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Monthly salary (INR)</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {salaries.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {s.firstName} {s.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {s.employeeCode} · {s.department.name}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="Not set"
                          value={salaryEdits[s.id] ?? (s.monthlySalary ?? "")}
                          onChange={(e) =>
                            setSalaryEdits((c) => ({ ...c, [s.id]: e.target.value }))
                          }
                          className={`${inputClass} w-44`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        {salaryEdits[s.id] !== undefined && (
                          <button
                            onClick={() => saveSalary(s)}
                            disabled={busy}
                            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                          >
                            Save
                          </button>
                        )}
                      </td>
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

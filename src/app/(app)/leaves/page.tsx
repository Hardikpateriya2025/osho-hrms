"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Employee = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
};

type LeaveRequest = {
  id: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  createdAt: string;
  employee: {
    employeeCode: string;
    firstName: string;
    lastName: string;
    department: { name: string };
  };
  reviewedBy: { name: string } | null;
};

type Filter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500";

const statusClass: Record<LeaveRequest["status"], string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function LeavesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [employeeId, setEmployeeId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadLeaves = useCallback(async () => {
    const query = filter === "ALL" ? "" : `?status=${filter}`;
    const response = await fetch(`/api/leaves${query}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to load leave requests.");
    }

    setLeaves(data);
  }, [filter]);

  useEffect(() => {
    async function initialize() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/employees");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load employees.");
        }

        setEmployees(data);
        await loadLeaves();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }

    initialize();
  }, [loadLeaves]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId, startDate, endDate, reason }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create leave request.");
      }

      setEmployeeId("");
      setStartDate("");
      setEndDate("");
      setReason("");
      await loadLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReview(
    id: string,
    status: "APPROVED" | "REJECTED"
  ) {
    setError("");

    try {
      const response = await fetch(`/api/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewNote: reviewNotes[id] || "",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to review leave request.");
      }

      await loadLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const pendingCount = leaves.filter((leave) => leave.status === "PENDING").length;
  const approvedCount = leaves.filter((leave) => leave.status === "APPROVED").length;
  const rejectedCount = leaves.filter((leave) => leave.status === "REJECTED").length;

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">
            Leave Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, review, and manage employee leave requests.
          </p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Pending", value: pendingCount, color: "text-amber-600" },
            { label: "Approved", value: approvedCount, color: "text-green-600" },
            { label: "Rejected", value: rejectedCount, color: "text-red-600" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className={`mt-2 text-3xl font-semibold ${item.color}`}>
                {item.value}
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">
            Create Leave Request
          </h2>

          <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Employee
              <select
                required
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
                className={inputClass}
              >
                <option value="">Select employee</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.employeeCode} — {employee.firstName} {employee.lastName}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm font-medium text-slate-700">
              Start Date
              <input
                required
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className={inputClass}
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-slate-700">
              End Date
              <input
                required
                type="date"
                min={startDate || undefined}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className={inputClass}
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-slate-700">
              Reason
              <input
                required
                minLength={3}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Enter reason for leave"
                className={inputClass}
              />
            </label>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving || employees.length === 0}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Submitting..." : "Create Request"}
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Leave Requests
            </h2>

            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as Filter)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All Requests</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {loading ? (
            <p className="p-6 text-sm text-slate-500">Loading requests...</p>
          ) : leaves.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No leave requests found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Leave Period</th>
                    <th className="px-5 py-3">Reason</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaves.map((leave) => (
                    <tr key={leave.id} className="align-top">
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {leave.employee.firstName} {leave.employee.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {leave.employee.employeeCode} · {leave.employee.department.name}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(leave.startDate)}
                        <span className="mx-1">–</span>
                        {formatDate(leave.endDate)}
                      </td>

                      <td className="max-w-xs px-5 py-4 text-slate-600">
                        {leave.reason}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass[leave.status]}`}>
                          {leave.status}
                        </span>
                        {leave.reviewedBy && (
                          <p className="mt-2 text-xs text-slate-500">
                            By {leave.reviewedBy.name}
                          </p>
                        )}
                      </td>

                      <td className="min-w-52 px-5 py-4">
                        {leave.status === "PENDING" ? (
                          <div className="space-y-2">
                            <input
                              value={reviewNotes[leave.id] || ""}
                              onChange={(event) =>
                                setReviewNotes((current) => ({
                                  ...current,
                                  [leave.id]: event.target.value,
                                }))
                              }
                              placeholder="Optional review note"
                              maxLength={500}
                              className={inputClass}
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleReview(leave.id, "APPROVED")}
                                className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReview(leave.id, "REJECTED")}
                                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            {leave.reviewNote || "No review note"}
                          </p>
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

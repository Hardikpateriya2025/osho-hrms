"use client";

import { useCallback, useEffect, useState } from "react";

type AttendanceStatus = "PRESENT" | "ABSENT" | "HALF_DAY";

type Employee = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  department: { name: string };
  attendance: {
    id: string;
    status: AttendanceStatus;
    checkIn: string | null;
    checkOut: string | null;
    remarks: string | null;
  }[];
};

type AttendanceForm = {
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  remarks: string;
};

function getToday(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 10);
}

function getTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes()
  ).padStart(2, "0")}`;
}

function toISOString(date: string, time: string): string | null {
  if (!time) return null;
  return new Date(`${date}T${time}:00`).toISOString();
}

const emptyForm: AttendanceForm = {
  status: "PRESENT",
  checkIn: "",
  checkOut: "",
  remarks: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500";

export default function AttendancePage() {
  const [date, setDate] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [forms, setForms] = useState<Record<string, AttendanceForm>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/attendance?date=${encodeURIComponent(date)}`
      );

      if (!response.ok) {
        throw new Error("Failed to load attendance.");
      }

      const data: Employee[] = await response.json();
      setEmployees(data);

      const nextForms: Record<string, AttendanceForm> = {};

      for (const employee of data) {
        const record = employee.attendance[0];

        nextForms[employee.id] = record
          ? {
              status: record.status,
              checkIn: getTime(record.checkIn),
              checkOut: getTime(record.checkOut),
              remarks: record.remarks ?? "",
            }
          : { ...emptyForm };
      }

      setForms(nextForms);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    if (!date) {
      setDate(getToday());
    }
  }, [date]);

  useEffect(() => {
    if (date) {
      void loadAttendance();
    }
  }, [date, loadAttendance]);

  function updateForm(
    employeeId: string,
    field: keyof AttendanceForm,
    value: string
  ) {
    setForms((current) => ({
      ...current,
      [employeeId]: {
        ...current[employeeId],
        [field]: value,
      },
    }));
  }

  async function saveAttendance(employeeId: string) {
    const form = forms[employeeId];
    if (!form) return;

    setSaving(employeeId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          date,
          status: form.status,
          checkIn: toISOString(date, form.checkIn),
          checkOut: toISOString(date, form.checkOut),
          remarks: form.remarks.trim() || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to save attendance.");
      }

      setSuccess("Attendance saved successfully.");

      await loadAttendance();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(null);
    }
  }

  const filteredEmployees = employees.filter((employee) => {
    const query = search.toLowerCase();

    return (
      employee.employeeCode.toLowerCase().includes(query) ||
      `${employee.firstName} ${employee.lastName}`
        .toLowerCase()
        .includes(query) ||
      employee.department.name.toLowerCase().includes(query)
    );
  });

  const recordedCount = employees.filter(
    (employee) => employee.attendance.length > 0
  ).length;

  const presentCount = employees.filter(
    (employee) => employee.attendance[0]?.status === "PRESENT"
  ).length;

  const absentCount = employees.filter(
    (employee) => employee.attendance[0]?.status === "ABSENT"
  ).length;

  const halfDayCount = employees.filter(
    (employee) => employee.attendance[0]?.status === "HALF_DAY"
  ).length;

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold">Attendance Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage daily employee attendance records.
          </p>
        </header>

        <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: "Total Employees", value: employees.length },
            { label: "Recorded", value: recordedCount },
            { label: "Present", value: presentCount },
            { label: "Absent", value: absentCount },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className="mt-2 text-2xl font-bold">{item.value}</p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <label
                htmlFor="attendance-date"
                className="mb-2 block text-sm font-medium"
              >
                Attendance Date
              </label>
              <input
                id="attendance-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="employee-search"
                className="mb-2 block text-sm font-medium"
              >
                Search Employees
              </label>
              <input
                id="employee-search"
                type="search"
                placeholder="Name, code or department..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={inputClass}
              />
            </div>

            <button
              type="button"
              onClick={() => void loadAttendance()}
              disabled={loading}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {success && (
            <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {success}
            </p>
          )}

          {loading ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Loading attendance...
            </p>
          ) : employees.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No active employees found for this date.
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="px-3 py-4 font-medium">Employee</th>
                    <th className="px-3 py-4 font-medium">Department</th>
                    <th className="px-3 py-4 font-medium">Status</th>
                    <th className="px-3 py-4 font-medium">Check In</th>
                    <th className="px-3 py-4 font-medium">Check Out</th>
                    <th className="px-3 py-4 font-medium">Remarks</th>
                    <th className="px-3 py-4 font-medium">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredEmployees.map((employee) => {
                    const form = forms[employee.id];
                    if (!form) return null;

                    return (
                      <tr
                        key={employee.id}
                        className="border-b border-slate-100"
                      >
                        <td className="px-3 py-4">
                          <p className="font-medium">
                            {employee.firstName} {employee.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {employee.employeeCode}
                          </p>
                        </td>

                        <td className="px-3 py-4">
                          {employee.department.name}
                        </td>

                        <td className="px-3 py-4">
                          <select
                            value={form.status}
                            onChange={(event) =>
                              updateForm(
                                employee.id,
                                "status",
                                event.target.value
                              )
                            }
                            className={inputClass}
                          >
                            <option value="PRESENT">Present</option>
                            <option value="ABSENT">Absent</option>
                            <option value="HALF_DAY">Half Day</option>
                          </select>
                        </td>

                        <td className="px-3 py-4">
                          <input
                            type="time"
                            value={form.checkIn}
                            onChange={(event) =>
                              updateForm(
                                employee.id,
                                "checkIn",
                                event.target.value
                              )
                            }
                            className={inputClass}
                          />
                        </td>

                        <td className="px-3 py-4">
                          <input
                            type="time"
                            value={form.checkOut}
                            onChange={(event) =>
                              updateForm(
                                employee.id,
                                "checkOut",
                                event.target.value
                              )
                            }
                            className={inputClass}
                          />
                        </td>

                        <td className="px-3 py-4">
                          <input
                            type="text"
                            maxLength={500}
                            placeholder="Optional remarks"
                            value={form.remarks}
                            onChange={(event) =>
                              updateForm(
                                employee.id,
                                "remarks",
                                event.target.value
                              )
                            }
                            className={inputClass}
                          />
                        </td>

                        <td className="px-3 py-4">
                          <button
                            type="button"
                            onClick={() =>
                              void saveAttendance(employee.id)
                            }
                            disabled={saving !== null}
                            className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {saving === employee.id ? "Saving..." : "Save"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {filteredEmployees.length === 0 && (
                <p className="py-10 text-center text-sm text-slate-500">
                  No employees match your search.
                </p>
              )}
            </div>
          )}
        </section>

        <p className="text-xs text-slate-500">
          Half-day records: {halfDayCount}. Attendance records are saved
          individually for the selected date.
        </p>
      </div>
    </main>
  );
}

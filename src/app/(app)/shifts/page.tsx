"use client";

import { useCallback, useEffect, useState } from "react";

type Shift = {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  createdAt: string;
};

type ShiftForm = {
  name: string;
  startTime: string;
  endTime: string;
};

const emptyForm: ShiftForm = {
  name: "",
  startTime: "09:00",
  endTime: "18:00",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500";

export default function ShiftsPage() {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [form, setForm] = useState<ShiftForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadShifts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/shifts");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load shifts.");
      }

      setShifts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShifts();
  }, [loadShifts]);

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(shift: Shift) {
    setEditingId(shift.id);
    setForm({
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  async function saveShift(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        editingId ? `/api/shifts/${editingId}` : "/api/shifts",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save shift.");
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
      setSuccess(
        editingId ? "Shift updated successfully." : "Shift created successfully."
      );

      await loadShifts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(shift: Shift) {
    const action = shift.isActive ? "deactivate" : "activate";

    if (
      !window.confirm(
        `Are you sure you want to ${action} the ${shift.name} shift?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/shifts/${shift.id}`, {
        method: shift.isActive ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        ...(shift.isActive
          ? {}
          : { body: JSON.stringify({ isActive: true }) }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Failed to ${action} shift.`);
      }

      setSuccess(`Shift ${action}d successfully.`);
      await loadShifts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const activeCount = shifts.filter((shift) => shift.isActive).length;
  const inactiveCount = shifts.length - activeCount;

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Shift Management</h1>
            <p className="mt-1 text-sm text-slate-500">
              Configure and manage employee work shifts.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
          >
            + Add Shift
          </button>
        </header>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: "Total Shifts", value: shifts.length },
            { label: "Active Shifts", value: activeCount },
            { label: "Inactive Shifts", value: inactiveCount },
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

        {error && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {success && (
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
            {success}
          </p>
        )}

        {showForm && (
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="mb-5 text-lg font-semibold">
              {editingId ? "Edit Shift" : "Create New Shift"}
            </h2>

            <form onSubmit={saveShift} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Shift Name
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="e.g. Morning Shift"
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Start Time
                  </label>
                  <input
                    required
                    type="time"
                    value={form.startTime}
                    onChange={(event) =>
                      setForm({ ...form, startTime: event.target.value })
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    End Time
                  </label>
                  <input
                    required
                    type="time"
                    value={form.endTime}
                    onChange={(event) =>
                      setForm({ ...form, endTime: event.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : editingId ? "Update Shift" : "Create Shift"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="font-semibold">All Shifts</h2>
          </div>

          {loading ? (
            <p className="p-10 text-center text-sm text-slate-500">
              Loading shifts...
            </p>
          ) : shifts.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              No shifts created yet. Click Add Shift to get started.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-medium">Shift Name</th>
                    <th className="px-5 py-4 font-medium">Start Time</th>
                    <th className="px-5 py-4 font-medium">End Time</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                    <th className="px-5 py-4 font-medium">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {shifts.map((shift) => (
                    <tr key={shift.id} className="border-t border-slate-100">
                      <td className="px-5 py-4 font-medium">{shift.name}</td>
                      <td className="px-5 py-4">{shift.startTime}</td>
                      <td className="px-5 py-4">{shift.endTime}</td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            shift.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {shift.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => openEditForm(shift)}
                            className="font-medium text-blue-600 hover:text-blue-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void changeStatus(shift)}
                            className="font-medium text-red-600 hover:text-red-800"
                          >
                            {shift.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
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

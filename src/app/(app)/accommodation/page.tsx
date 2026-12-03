"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Employee = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  status: "ACTIVE" | "INACTIVE";
};

type Bed = {
  id: string;
  label: string;
  isActive: boolean;
  occupant: {
    allocationId: string;
    startDate: string;
    employee: { employeeCode: string; firstName: string; lastName: string };
  } | null;
};

type Room = {
  id: string;
  name: string;
  building: string | null;
  floor: string | null;
  isActive: boolean;
  beds: Bed[];
};

type History = {
  id: string;
  startDate: string;
  endDate: string | null;
  bed: { label: string; room: { name: string } };
  employee: { employeeCode: string; firstName: string; lastName: string };
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500";

const today = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function AccommodationPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [history, setHistory] = useState<History[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");
  const [bedCount, setBedCount] = useState("2");

  const [allocBed, setAllocBed] = useState<string | null>(null);
  const [allocEmployee, setAllocEmployee] = useState("");
  const [allocDate, setAllocDate] = useState(today);

  const load = useCallback(async () => {
    const [accRes, empRes] = await Promise.all([
      fetch("/api/accommodation"),
      fetch("/api/employees"),
    ]);
    const acc = await accRes.json();
    const emp = await empRes.json();
    if (!accRes.ok) throw new Error(acc.error || "Unable to load accommodation.");
    if (!empRes.ok) throw new Error(emp.error || "Unable to load employees.");
    setRooms(acc.rooms);
    setHistory(acc.history);
    setEmployees(emp.filter((e: Employee) => e.status === "ACTIVE"));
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

  async function call(url: string, method: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");
      await load();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await call("/api/accommodation/rooms", "POST", {
      name,
      building: building || undefined,
      floor: floor || undefined,
      bedCount: Number(bedCount),
    });
    if (ok) {
      setName("");
      setBuilding("");
      setFloor("");
      setBedCount("2");
    }
  }

  async function allocate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!allocBed) return;
    const ok = await call("/api/accommodation/allocations", "POST", {
      bedId: allocBed,
      employeeId: allocEmployee,
      startDate: allocDate,
    });
    if (ok) {
      setAllocBed(null);
      setAllocEmployee("");
    }
  }

  const activeBeds = rooms
    .filter((r) => r.isActive)
    .flatMap((r) => r.beds.filter((b) => b.isActive));
  const occupied = activeBeds.filter((b) => b.occupant).length;
  const housed = new Set(
    rooms.flatMap((r) => r.beds.filter((b) => b.occupant).map((b) => b.occupant!.employee.employeeCode))
  );

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-900">Accommodation</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage rooms and beds, and allocate staff to beds.
          </p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total beds", value: activeBeds.length },
            { label: "Occupied", value: occupied },
            { label: "Vacant", value: activeBeds.length - occupied },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className="mt-2 text-3xl font-semibold text-slate-900">{item.value}</p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">Add Room</h2>
          <form onSubmit={createRoom} className="grid gap-4 md:grid-cols-4">
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Room name
              <input required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="e.g. R-101" />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Building
              <input maxLength={50} value={building} onChange={(e) => setBuilding(e.target.value)} className={inputClass} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Floor
              <input maxLength={20} value={floor} onChange={(e) => setFloor(e.target.value)} className={inputClass} />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Number of beds
              <input required type="number" min={1} max={30} value={bedCount} onChange={(e) => setBedCount(e.target.value)} className={inputClass} />
            </label>
            <div className="md:col-span-4">
              <button type="submit" disabled={busy} className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
                Create Room
              </button>
            </div>
          </form>
        </section>

        {loading ? (
          <p className="text-sm text-slate-500">Loading rooms...</p>
        ) : rooms.length === 0 ? (
          <p className="text-sm text-slate-500">No rooms yet. Add one above.</p>
        ) : (
          <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room) => (
              <div key={room.id} className={`rounded-xl border bg-white p-5 ${room.isActive ? "border-slate-200" : "border-slate-200 opacity-60"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{room.name}</h3>
                    <p className="text-xs text-slate-500">
                      {[room.building, room.floor && `Floor ${room.floor}`].filter(Boolean).join(" · ") || "—"}
                      {!room.isActive && " · Inactive"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => call(`/api/accommodation/rooms/${room.id}`, "PATCH", { addBeds: 1 })}
                      disabled={busy || !room.isActive}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      + Bed
                    </button>
                    <button
                      onClick={() => call(`/api/accommodation/rooms/${room.id}`, "PATCH", { isActive: !room.isActive })}
                      disabled={busy}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      {room.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>

                <ul className="mt-4 space-y-2">
                  {room.beds.map((bed) => (
                    <li key={bed.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span className="font-medium text-slate-700">{bed.label}</span>
                      {bed.occupant ? (
                        <span className="flex items-center gap-2">
                          <span className="text-slate-600">
                            {bed.occupant.employee.firstName} {bed.occupant.employee.lastName}
                            <span className="ml-1 text-xs text-slate-400">({bed.occupant.employee.employeeCode})</span>
                          </span>
                          <button
                            onClick={() => call(`/api/accommodation/allocations/${bed.occupant!.allocationId}`, "PATCH", { endDate: today() })}
                            disabled={busy}
                            className="rounded-md bg-red-600 px-2 py-1 text-xs text-white hover:bg-red-700"
                          >
                            Vacate
                          </button>
                        </span>
                      ) : room.isActive ? (
                        <button
                          onClick={() => { setAllocBed(bed.id); setAllocEmployee(""); setAllocDate(today()); }}
                          className="rounded-md bg-green-600 px-2 py-1 text-xs text-white hover:bg-green-700"
                        >
                          Allocate
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Vacant</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )}

        {allocBed && (
          <section className="rounded-xl border border-blue-200 bg-blue-50 p-6">
            <h2 className="mb-4 text-lg font-semibold text-slate-900">Allocate Bed</h2>
            <form onSubmit={allocate} className="grid gap-4 md:grid-cols-3">
              <label className="space-y-1 text-sm font-medium text-slate-700">
                Employee
                <select required value={allocEmployee} onChange={(e) => setAllocEmployee(e.target.value)} className={inputClass}>
                  <option value="">Select employee</option>
                  {employees
                    .filter((e) => !housed.has(e.employeeCode))
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.employeeCode} — {e.firstName} {e.lastName}
                      </option>
                    ))}
                </select>
              </label>
              <label className="space-y-1 text-sm font-medium text-slate-700">
                Start date
                <input required type="date" value={allocDate} onChange={(e) => setAllocDate(e.target.value)} className={inputClass} />
              </label>
              <div className="flex items-end gap-2">
                <button type="submit" disabled={busy} className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
                  Confirm
                </button>
                <button type="button" onClick={() => setAllocBed(null)} className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm text-slate-700">
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-900">Allocation History</h2>
          </div>
          {history.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No allocations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Room / Bed</th>
                    <th className="px-5 py-3">From</th>
                    <th className="px-5 py-3">To</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="px-5 py-3 text-slate-900">
                        {h.employee.firstName} {h.employee.lastName}
                        <span className="ml-1 text-xs text-slate-400">({h.employee.employeeCode})</span>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{h.bed.room.name} / {h.bed.label}</td>
                      <td className="px-5 py-3 text-slate-600">{formatDate(h.startDate)}</td>
                      <td className="px-5 py-3 text-slate-600">{h.endDate ? formatDate(h.endDate) : "Current"}</td>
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

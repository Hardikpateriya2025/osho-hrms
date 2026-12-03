"use client";

import { useCallback, useEffect, useState } from "react";

type Department = { id: string; name: string };
type Shift = { id: string; name: string };

type Employee = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  designation: string;
  dateOfJoining: string;
  dateOfLeaving: string | null;
  status: "ACTIVE" | "INACTIVE";
  department: Department;
  shift: Shift | null;
};

type EmployeeForm = {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  designation: string;
  dateOfJoining: string;
  departmentId: string;
  shiftId: string;
};

const emptyForm: EmployeeForm = {
  employeeCode: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  designation: "",
  dateOfJoining: "",
  departmentId: "",
  shiftId: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [viewEmployee, setViewEmployee] = useState<Employee | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EmployeeForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadEmployees = useCallback(async (query = "") => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("search", query.trim());

      const response = await fetch(`/api/employees?${params}`);
      if (!response.ok) throw new Error("Unable to load employees.");

      setEmployees((await response.json()) as Employee[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load employees.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOptions = useCallback(async () => {
    const response = await fetch("/api/employees/options");
    if (!response.ok) throw new Error("Unable to load departments and shifts.");

    const data = (await response.json()) as {
      departments: Department[];
      shifts: Shift[];
    };

    setDepartments(data.departments);
    setShifts(data.shifts);
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  function startAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);

    void loadOptions().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Unable to load options.")
    );
  }

  async function startEdit(employee: Employee) {
    setError("");

    try {
      await loadOptions();

      setEditingId(employee.id);
      setForm({
        employeeCode: employee.employeeCode,
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email ?? "",
        phone: employee.phone ?? "",
        designation: employee.designation,
        dateOfJoining: employee.dateOfJoining.slice(0, 10),
        departmentId: employee.department.id,
        shiftId: employee.shift?.id ?? "",
      });

      setShowForm(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load form options.");
    }
  }

  function updateField(
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        editingId ? `/api/employees/${editingId}` : "/api/employees",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save employee.");

      setShowForm(false);
      setSuccess(editingId ? "Employee updated successfully." : "Employee created successfully.");
      await loadEmployees(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save employee.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(
    employee: Employee,
    action: "deactivate" | "reactivate"
  ) {
    const message =
      action === "deactivate"
        ? "Deactivate this employee?"
        : "Reactivate this employee?";

    if (!window.confirm(message)) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        action === "deactivate"
          ? `/api/employees/${employee.id}`
          : `/api/employees/${employee.id}/reactivate`,
        { method: action === "deactivate" ? "DELETE" : "POST" }
      );

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Unable to ${action} employee.`);

      setSuccess(`Employee ${action === "deactivate" ? "deactivated" : "reactivated"} successfully.`);
      await loadEmployees(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} employee.`);
    }
  }

  const visibleEmployees = employees.filter(
    (employee) =>
      statusFilter === "ALL" || employee.status === statusFilter
  );

  return (
    <main className="min-h-screen bg-slate-100 p-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Employee Management</h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage employee records and information.
            </p>
          </div>
          <button onClick={startAdd} className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700">
            + Add Employee
          </button>
        </header>

        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {success && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{success}</p>}

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void loadEmployees(search);
            }}
            className="mb-6 flex flex-col gap-3 sm:flex-row"
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, email or employee code..."
              className={inputClass}
            />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={`${inputClass} sm:max-w-44`}
              aria-label="Filter by status"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <button type="submit" className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm text-white">
              Search
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-slate-500">
                <tr>
                  {["Employee", "Code", "Department", "Designation", "Shift", "Status", "Actions"].map((heading) => (
                    <th key={heading} className="whitespace-nowrap px-4 py-3">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={7} className="p-10 text-center text-slate-500">Loading employees...</td></tr>
                ) : visibleEmployees.length === 0 ? (
                  <tr><td colSpan={7} className="p-10 text-center text-slate-500">No employees found.</td></tr>
                ) : (
                  visibleEmployees.map((employee) => (
                    <tr key={employee.id} className="hover:bg-slate-50">
                      <td className="px-4 py-4">
                        <p className="font-medium text-slate-900">{employee.firstName} {employee.lastName}</p>
                        <p className="text-xs text-slate-500">{employee.email || "No email"}</p>
                      </td>
                      <td className="px-4 py-4">{employee.employeeCode}</td>
                      <td className="px-4 py-4">{employee.department.name}</td>
                      <td className="px-4 py-4">{employee.designation}</td>
                      <td className="px-4 py-4">{employee.shift?.name || "Unassigned"}</td>
                      <td className="px-4 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs ${employee.status === "ACTIVE" ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                          {employee.status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <button onClick={() => setViewEmployee(employee)} className="text-slate-700 hover:underline">View</button>
                          <button onClick={() => void startEdit(employee)} className="text-blue-600 hover:underline">Edit</button>
                          {employee.status === "ACTIVE" ? (
                            <button onClick={() => void changeStatus(employee, "deactivate")} className="text-red-600 hover:underline">Deactivate</button>
                          ) : (
                            <button onClick={() => void changeStatus(employee, "reactivate")} className="text-green-700 hover:underline">Reactivate</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-slate-500">{visibleEmployees.length} employee(s) shown</p>
        </section>

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
            <section className="my-auto w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">{editingId ? "Edit Employee" : "Add New Employee"}</h2>
                <button type="button" onClick={() => setShowForm(false)} className="text-xl text-slate-500">×</button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="grid gap-4 sm:grid-cols-2">
                  {([
                    ["employeeCode", "Employee Code", true],
                    ["firstName", "First Name", true],
                    ["lastName", "Last Name", true],
                    ["email", "Email", false],
                    ["phone", "Phone", false],
                    ["designation", "Designation", true],
                  ] as const).map(([name, label, required]) => (
                    <label key={name} className="block">
                      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}{required ? " *" : ""}</span>
                      <input name={name} value={form[name]} onChange={updateField} required={required} type={name === "email" ? "email" : "text"} className={inputClass} />
                    </label>
                  ))}
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Date of Joining *</span>
                    <input type="date" name="dateOfJoining" value={form.dateOfJoining} onChange={updateField} required className={inputClass} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Department *</span>
                    <select name="departmentId" value={form.departmentId} onChange={updateField} required className={inputClass}>
                      <option value="">Select Department</option>
                      {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Shift</span>
                    <select name="shiftId" value={form.shiftId} onChange={updateField} className={inputClass}>
                      <option value="">No shift assigned</option>
                      {shifts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                </div>
                {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
                <div className="mt-6 flex justify-end gap-3">
                  <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancel</button>
                  <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-5 py-2 text-sm text-white disabled:opacity-50">
                    {saving ? "Saving..." : editingId ? "Update Employee" : "Save Employee"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {viewEmployee && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <section className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">Employee Details</h2>
                <button onClick={() => setViewEmployee(null)} className="text-xl text-slate-500">×</button>
              </div>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                {([
                  ["Employee Code", viewEmployee.employeeCode],
                  ["Name", `${viewEmployee.firstName} ${viewEmployee.lastName}`],
                  ["Email", viewEmployee.email || "—"],
                  ["Phone", viewEmployee.phone || "—"],
                  ["Designation", viewEmployee.designation],
                  ["Department", viewEmployee.department.name],
                  ["Shift", viewEmployee.shift?.name || "Unassigned"],
                  ["Joining Date", new Date(viewEmployee.dateOfJoining).toLocaleDateString()],
                  ["Status", viewEmployee.status],
                  ["Leaving Date", viewEmployee.dateOfLeaving ? new Date(viewEmployee.dateOfLeaving).toLocaleDateString() : "—"],
                ]).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="mt-1 font-medium text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6 flex justify-end">
                <button onClick={() => setViewEmployee(null)} className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white">Close</button>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

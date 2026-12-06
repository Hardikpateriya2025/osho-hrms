import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { salarySchema } from "@/features/payroll/payroll.schema";
import { getSalaries, setSalary } from "@/features/payroll/payroll.service";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    return NextResponse.json(await getSalaries());
  } catch (error) {
    return handleError(error, "Failed to load salaries.");
  }
}

export async function PUT(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const data = salarySchema.parse(await request.json());
    const salary = await setSalary(data.employeeId, data.monthlySalary, data.effectiveFrom, data.note);

    await logAudit({
      user,
      action: "SET_SALARY",
      entity: "SalaryStructure",
      entityId: data.employeeId,
      summary: `Set monthly salary for employee ${data.employeeId}`,
    });

    return NextResponse.json(salary);
  } catch (error) {
    return handleError(error, "Failed to save salary.");
  }
}

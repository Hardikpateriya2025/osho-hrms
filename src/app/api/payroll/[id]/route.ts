import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { updatePayrollSchema } from "@/features/payroll/payroll.schema";
import { updatePayroll } from "@/features/payroll/payroll.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const data = updatePayrollSchema.parse(await request.json());
    const payroll = await updatePayroll(id, data);

    await logAudit({
      user,
      action: data.status ? `PAYROLL_${data.status}` : "UPDATE",
      entity: "Payroll",
      entityId: id,
      summary: data.status
        ? `Marked payroll ${payroll.employee.employeeCode} (${payroll.month}) as ${data.status}`
        : `Adjusted payroll ${payroll.employee.employeeCode} (${payroll.month})`,
    });

    return NextResponse.json(payroll);
  } catch (error) {
    return handleError(error, "Failed to update payroll.");
  }
}

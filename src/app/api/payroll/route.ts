import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized, currentMonth } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { generatePayrollSchema, monthSchema } from "@/features/payroll/payroll.schema";
import { generatePayroll, getPayroll } from "@/features/payroll/payroll.service";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const month = monthSchema.parse(
      request.nextUrl.searchParams.get("month") || currentMonth()
    );
    return NextResponse.json(await getPayroll(month));
  } catch (error) {
    return handleError(error, "Failed to load payroll.");
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { month } = generatePayrollSchema.parse(await request.json());
    const result = await generatePayroll(month);

    await logAudit({
      user,
      action: "GENERATE",
      entity: "Payroll",
      entityId: month,
      summary: `Generated payroll for ${month}: ${result.created} created, ${result.updated} refreshed, ${result.skipped} skipped`,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleError(error, "Failed to generate payroll.");
  }
}

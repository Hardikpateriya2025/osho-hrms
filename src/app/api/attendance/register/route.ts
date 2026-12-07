import { NextRequest, NextResponse } from "next/server";
import { currentMonth, getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { getRegister, registerCellSchema, setCell } from "@/features/attendance/register.service";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const month = request.nextUrl.searchParams.get("month") || currentMonth();
    return NextResponse.json(await getRegister(month));
  } catch (error) {
    return handleError(error, "Failed to load attendance register.");
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const data = registerCellSchema.parse(await request.json());
    await setCell(data);
    await logAudit({
      user,
      action: "MARK",
      entity: "Attendance",
      entityId: data.employeeId,
      summary: `Register: ${data.status ?? "cleared"} for employee ${data.employeeId} on ${data.date}`,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to save attendance.");
  }
}

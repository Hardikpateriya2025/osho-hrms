import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { registerArrivalSchema, setArrival } from "@/features/attendance/register.service";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const data = registerArrivalSchema.parse(await request.json());
    const result = await setArrival(data);
    await logAudit({
      user,
      action: "MARK",
      entity: "Attendance",
      entityId: data.employeeId,
      summary: data.time
        ? `Arrival ${data.time} recorded for employee ${data.employeeId} on ${data.date}${result.late ? ` (${result.late} min late)` : ""}`
        : `Arrival time cleared for employee ${data.employeeId} on ${data.date}`,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error, "Failed to save arrival time.");
  }
}

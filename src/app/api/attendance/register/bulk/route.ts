import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { markAllPresent, registerBulkSchema } from "@/features/attendance/register.service";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { date } = registerBulkSchema.parse(await request.json());
    const result = await markAllPresent(date);
    await logAudit({
      user,
      action: "MARK",
      entity: "Attendance",
      summary: `Register: marked ${result.marked} unmarked employees present on ${date}`,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleError(error, "Failed to mark attendance.");
  }
}

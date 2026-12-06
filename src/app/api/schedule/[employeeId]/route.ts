import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { saveScheduleSchema } from "@/features/schedule/schedule.schema";
import { saveSchedule } from "@/features/schedule/schedule.service";

type RouteContext = { params: Promise<{ employeeId: string }> };

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { employeeId } = await params;
    const data = saveScheduleSchema.parse(await request.json());
    const schedule = await saveSchedule(employeeId, data);

    await logAudit({
      user,
      action: "UPDATE",
      entity: "Schedule",
      entityId: employeeId,
      summary: `Updated schedule for employee ${employeeId} (${data.inTime ?? "-"} to ${data.outTime ?? "-"})`,
    });

    return NextResponse.json(schedule);
  } catch (error) {
    return handleError(error, "Failed to save schedule.");
  }
}

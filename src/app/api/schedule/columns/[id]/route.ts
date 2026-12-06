import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { updateColumnSchema } from "@/features/schedule/schedule.schema";
import { updateColumn } from "@/features/schedule/schedule.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const data = updateColumnSchema.parse(await request.json());
    const column = await updateColumn(id, data);

    await logAudit({
      user,
      action: data.isActive === false ? "HIDE" : "UPDATE",
      entity: "ScheduleColumn",
      entityId: id,
      summary: `${data.isActive === false ? "Removed" : "Updated"} schedule column "${column.name}"`,
    });

    return NextResponse.json(column);
  } catch (error) {
    return handleError(error, "Failed to update column.");
  }
}

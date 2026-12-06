import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { createColumnSchema } from "@/features/schedule/schedule.schema";
import { createColumn } from "@/features/schedule/schedule.service";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { name } = createColumnSchema.parse(await request.json());
    const column = await createColumn(name);

    await logAudit({
      user,
      action: "CREATE",
      entity: "ScheduleColumn",
      entityId: column.id,
      summary: `Added schedule column "${column.name}"`,
    });

    return NextResponse.json(column, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to add column.");
  }
}

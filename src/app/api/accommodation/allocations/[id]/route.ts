import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { vacateSchema } from "@/features/accommodation/accommodation.schema";
import { vacateBed } from "@/features/accommodation/accommodation.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const { endDate } = vacateSchema.parse(await request.json());
    const allocation = await vacateBed(id, endDate);

    await logAudit({
      user,
      action: "VACATE",
      entity: "BedAllocation",
      entityId: id,
      summary: `Vacated ${allocation.employee.employeeCode} from ${allocation.bed.room.name}/${allocation.bed.label}`,
    });

    return NextResponse.json(allocation);
  } catch (error) {
    return handleError(error, "Failed to vacate bed.");
  }
}

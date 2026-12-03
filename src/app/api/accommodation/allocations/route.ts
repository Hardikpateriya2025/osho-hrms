import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { allocateSchema } from "@/features/accommodation/accommodation.schema";
import { allocateBed } from "@/features/accommodation/accommodation.service";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const data = allocateSchema.parse(await request.json());
    const allocation = await allocateBed(data);

    await logAudit({
      user,
      action: "ALLOCATE",
      entity: "BedAllocation",
      entityId: allocation.id,
      summary: `Allocated ${allocation.employee.employeeCode} to ${allocation.bed.room.name}/${allocation.bed.label}`,
    });

    return NextResponse.json(allocation, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to allocate bed.");
  }
}

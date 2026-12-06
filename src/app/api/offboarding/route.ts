import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { startOffboardingSchema } from "@/features/offboarding/offboarding.schema";
import { listOffboarding, startOffboarding } from "@/features/offboarding/offboarding.service";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    return NextResponse.json(await listOffboarding());
  } catch (error) {
    return handleError(error, "Failed to load exits.");
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const data = startOffboardingSchema.parse(await request.json());
    const row = await startOffboarding(data);
    await logAudit({
      user,
      action: "CREATE",
      entity: "Offboarding",
      entityId: row.id,
      summary: `Started exit for ${row.employee.name} (last day ${row.lastWorkingDay})`,
    });
    return NextResponse.json(row, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to start exit process.");
  }
}

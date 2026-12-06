import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { updateOffboardingSchema } from "@/features/offboarding/offboarding.schema";
import { cancelOffboarding, updateOffboarding } from "@/features/offboarding/offboarding.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { id } = await params;
    const data = updateOffboardingSchema.parse(await request.json());
    const row = await updateOffboarding(id, data);
    await logAudit({
      user,
      action: data.action === "SETTLE" ? "SETTLE" : "UPDATE",
      entity: "Offboarding",
      entityId: id,
      summary:
        data.action === "SETTLE"
          ? `Settled final payment for ${row.employee.name}: Rs ${row.netSettlement}`
          : `Updated exit details for ${row.employee.name}`,
    });
    return NextResponse.json(row);
  } catch (error) {
    return handleError(error, "Failed to update exit process.");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { id } = await params;
    await cancelOffboarding(id);
    await logAudit({ user, action: "DELETE", entity: "Offboarding", entityId: id, summary: "Cancelled exit process" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to cancel exit process.");
  }
}

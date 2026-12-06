import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { deleteInvite, markComplete } from "@/features/onboarding/onboarding.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(_request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { id } = await params;
    const row = await markComplete(id);
    await logAudit({ user, action: "UPDATE", entity: "Onboarding", entityId: id, summary: "Marked onboarding completed" });
    return NextResponse.json({ id: row.id, status: row.status });
  } catch (error) {
    return handleError(error, "Failed to update onboarding.");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { id } = await params;
    await deleteInvite(id);
    await logAudit({ user, action: "DELETE", entity: "Onboarding", entityId: id, summary: "Deleted onboarding invite" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to delete onboarding.");
  }
}

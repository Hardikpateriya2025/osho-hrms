import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { createInvite, createInviteSchema, listOnboarding } from "@/features/onboarding/onboarding.service";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    return NextResponse.json(await listOnboarding());
  } catch (error) {
    return handleError(error, "Failed to load onboarding.");
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const data = createInviteSchema.parse(await request.json());
    const row = await createInvite(data);
    await logAudit({
      user,
      action: "CREATE",
      entity: "Onboarding",
      entityId: row.id,
      summary: `Created onboarding invite for employee ${data.employeeId}`,
    });
    return NextResponse.json({ id: row.id, token: row.token }, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to create onboarding invite.");
  }
}

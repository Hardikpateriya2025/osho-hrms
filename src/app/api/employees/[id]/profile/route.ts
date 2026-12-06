import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { updateProfileSchema } from "@/features/employees/profile.schema";
import { getProfile, updateProfile } from "@/features/employees/profile.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    return NextResponse.json(await getProfile(id));
  } catch (error) {
    return handleError(error, "Failed to load employee profile.");
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const data = updateProfileSchema.parse(await request.json());
    await updateProfile(id, data);

    await logAudit({
      user,
      action: "UPDATE",
      entity: "EmployeeProfile",
      entityId: id,
      summary: `Updated profile details for employee ${id}`,
    });

    return NextResponse.json(await getProfile(id));
  } catch (error) {
    return handleError(error, "Failed to update profile.");
  }
}

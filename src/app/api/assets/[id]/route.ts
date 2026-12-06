import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { updateAssetSchema } from "@/features/assets/asset.schema";
import { setAssetActive } from "@/features/assets/asset.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { id } = await params;
    const { isActive } = updateAssetSchema.parse(await request.json());
    const asset = await setAssetActive(id, isActive);
    await logAudit({
      user,
      action: "UPDATE",
      entity: "Asset",
      entityId: id,
      summary: `${isActive ? "Restored" : "Retired"} asset ${asset.name}`,
    });
    return NextResponse.json(asset);
  } catch (error) {
    return handleError(error, "Failed to update asset.");
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { returnAssetSchema } from "@/features/assets/asset.schema";
import { returnAsset } from "@/features/assets/asset.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const { id } = await params;
    const { returnedOn } = returnAssetSchema.parse(await request.json());
    const row = await returnAsset(id, returnedOn);
    await logAudit({
      user,
      action: "RETURN",
      entity: "AssetAssignment",
      entityId: id,
      summary: `Asset returned on ${returnedOn} (assignment ${id})`,
    });
    return NextResponse.json(row);
  } catch (error) {
    return handleError(error, "Failed to return asset.");
  }
}

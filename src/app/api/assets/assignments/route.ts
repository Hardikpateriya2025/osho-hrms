import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { assignAssetSchema } from "@/features/assets/asset.schema";
import { assignAsset } from "@/features/assets/asset.service";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const data = assignAssetSchema.parse(await request.json());
    const row = await assignAsset(data);
    await logAudit({
      user,
      action: "ASSIGN",
      entity: "AssetAssignment",
      entityId: row.id,
      summary: `Assigned asset ${data.assetId} to employee ${data.employeeId}`,
    });
    return NextResponse.json(row, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to assign asset.");
  }
}

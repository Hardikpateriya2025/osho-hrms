import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { createAssetSchema } from "@/features/assets/asset.schema";
import { createAsset, listAssets } from "@/features/assets/asset.service";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    return NextResponse.json(await listAssets());
  } catch (error) {
    return handleError(error, "Failed to load assets.");
  }
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  try {
    const data = createAssetSchema.parse(await request.json());
    const asset = await createAsset(data);
    await logAudit({
      user,
      action: "CREATE",
      entity: "Asset",
      entityId: asset.id,
      summary: `Added asset ${asset.assetType} - ${asset.name}${asset.identifier ? ` (${asset.identifier})` : ""}`,
    });
    return NextResponse.json(asset, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to add asset.");
  }
}

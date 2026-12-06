import { NextRequest, NextResponse } from "next/server";
import { handleError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { getJoinInfo, saveJoinDetails } from "@/features/onboarding/onboarding.service";

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params;
    return NextResponse.json(await getJoinInfo(token), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error, "Failed to load your joining form.");
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params;
    const { employeeId } = await saveJoinDetails(token, await request.json());
    await logAudit({ user: undefined, action: "SELF_SERVICE", entity: "Onboarding", entityId: employeeId, summary: "New joiner submitted personal and bank details" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to save your details.");
  }
}

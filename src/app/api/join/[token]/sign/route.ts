import { NextRequest, NextResponse } from "next/server";
import { handleError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { signOffer } from "@/features/onboarding/onboarding.service";

type RouteContext = { params: Promise<{ token: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params;
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const { employeeId, name } = await signOffer(token, await request.json(), ip);
    await logAudit({ user: undefined, action: "SIGN", entity: "Onboarding", entityId: employeeId, summary: `Offer letter signed online by "${name}" (IP ${ip})` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to sign the offer letter.");
  }
}

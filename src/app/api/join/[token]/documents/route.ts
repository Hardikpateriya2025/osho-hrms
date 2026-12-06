import { NextRequest, NextResponse } from "next/server";
import { handleError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { uploadJoinDocument } from "@/features/onboarding/onboarding.service";

type RouteContext = { params: Promise<{ token: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { token } = await params;
    const doc = await uploadJoinDocument(token, await request.formData());
    await logAudit({ user: undefined, action: "SELF_SERVICE", entity: "EmployeeDocument", entityId: doc.id, summary: `New joiner uploaded "${doc.title}" (${doc.category})` });
    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to upload document.");
  }
}

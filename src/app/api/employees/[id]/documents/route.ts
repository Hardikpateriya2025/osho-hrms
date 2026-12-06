import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { addDocument } from "@/features/documents/document.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const doc = await addDocument(id, await request.formData());

    await logAudit({
      user,
      action: "UPLOAD",
      entity: "EmployeeDocument",
      entityId: doc.id,
      summary: `Uploaded document "${doc.title}" (${doc.category}) for employee ${id}`,
    });

    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to upload document.");
  }
}

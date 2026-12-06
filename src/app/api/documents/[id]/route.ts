import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { deleteDocument, getDocumentFile } from "@/features/documents/document.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const doc = await getDocumentFile(id);
    return new NextResponse(new Uint8Array(doc.data), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `inline; filename="${doc.fileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleError(error, "Failed to load document.");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const doc = await deleteDocument(id);

    await logAudit({
      user,
      action: "DELETE",
      entity: "EmployeeDocument",
      entityId: id,
      summary: `Deleted document "${doc.title}" for employee ${doc.employeeId}`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "Failed to delete document.");
  }
}

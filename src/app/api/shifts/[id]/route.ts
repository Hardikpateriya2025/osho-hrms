import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { logAudit } from "@/lib/audit";

import { auth } from "@/auth";
import { updateShiftSchema } from "@/features/shifts/shift.schema";
import {
  deactivateShift,
  updateShift,
} from "@/features/shifts/shift.service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const data = updateShiftSchema.parse(body);

    const shift = await updateShift(id, data);

    await logAudit({
      user: session.user,
      action: "UPDATE",
      entity: "Shift",
      entityId: id,
      summary: `Updated shift ${shift.name}`,
    });

    return NextResponse.json(shift);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid shift data.", details: error.issues },
        { status: 400 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A shift with this name already exists." },
        { status: 409 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "Shift not found." }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to update shift." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const shift = await deactivateShift(id);

    await logAudit({
      user: session.user,
      action: "DEACTIVATE",
      entity: "Shift",
      entityId: id,
      summary: `Deactivated shift ${shift.name}`,
    });

    return NextResponse.json(shift);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "Shift not found." }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to deactivate shift." },
      { status: 500 }
    );
  }
}

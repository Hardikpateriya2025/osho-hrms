import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { logAudit } from "@/lib/audit";

import { auth } from "@/auth";
import { shiftSchema } from "@/features/shifts/shift.schema";
import {
  createShift,
  getShifts,
} from "@/features/shifts/shift.service";

export async function GET() {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json(await getShifts());
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch shifts." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json();
    const data = shiftSchema.parse(body);
    const shift = await createShift(data);

    await logAudit({
      user: session.user,
      action: "CREATE",
      entity: "Shift",
      entityId: shift.id,
      summary: `Created shift ${shift.name} (${shift.startTime}-${shift.endTime})`,
    });

    return NextResponse.json(shift, { status: 201 });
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

    return NextResponse.json(
      { error: "Failed to create shift." },
      { status: 500 }
    );
  }
}

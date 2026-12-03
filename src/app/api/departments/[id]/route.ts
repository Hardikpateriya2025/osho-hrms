import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { logAudit } from "@/lib/audit";

const departmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().max(20).optional(),
  description: z.string().trim().max(500).optional(),
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body: unknown = await request.json();
    const data = departmentSchema.parse(body);

    const department = await prisma.department.update({
      where: { id },
      data: {
        name: data.name,
        code: data.code || null,
        description: data.description || null,
      },
    });

    await logAudit({
      user: session.user,
      action: "UPDATE",
      entity: "Department",
      entityId: id,
      summary: `Updated department ${department.name}`,
    });

    return NextResponse.json(department);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid department details", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Unable to update department" },
      { status: 500 }
    );
  }
}

export async function DELETE(_: Request, { params }: RouteContext) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const department = await prisma.department.update({
      where: { id },
      data: { isActive: false },
    });

    await logAudit({
      user: session.user,
      action: "DEACTIVATE",
      entity: "Department",
      entityId: id,
      summary: `Deactivated department ${department.name}`,
    });

    return NextResponse.json(department);
  } catch {
    return NextResponse.json(
      { error: "Unable to deactivate department" },
      { status: 500 }
    );
  }
}

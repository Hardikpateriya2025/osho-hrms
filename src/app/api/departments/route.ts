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

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const departments = await prisma.department.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(departments);
}

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json();
    const data = departmentSchema.parse(body);

    const department = await prisma.department.create({
      data: {
        name: data.name,
        code: data.code || null,
        description: data.description || null,
      },
    });

    await logAudit({
      user: session.user,
      action: "CREATE",
      entity: "Department",
      entityId: department.id,
      summary: `Created department ${department.name}`,
    });

    return NextResponse.json(department, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid department details", details: error.issues },
        { status: 400 }
      );
    }

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Department name or code already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Unable to create department" },
      { status: 500 }
    );
  }
}

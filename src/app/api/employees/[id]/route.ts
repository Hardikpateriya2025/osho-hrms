import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/db/prisma";
import { updateEmployeeSchema } from "@/features/employees/employee.schema";
import {
  deactivateEmployee,
  updateEmployee,
} from "@/features/employees/employee.service";
import { logAudit } from "@/lib/audit";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_: Request, { params }: RouteContext) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      department: true,
      shift: true,
    },
  });

  if (!employee) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  return NextResponse.json(employee);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body: unknown = await request.json();
    const data = updateEmployeeSchema.parse(body);
    const employee = await updateEmployee(id, data);

    await logAudit({
      user: session.user,
      action: "UPDATE",
      entity: "Employee",
      entityId: id,
      summary: `Updated employee ${employee.employeeCode} (${employee.firstName} ${employee.lastName})`,
    });

    return NextResponse.json(employee);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.issues },
        { status: 400 }
      );
    }

    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json(
        { error: "Employee code or email already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Unable to update employee" },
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
    const employee = await deactivateEmployee(id);

    await logAudit({
      user: session.user,
      action: "DEACTIVATE",
      entity: "Employee",
      entityId: id,
      summary: `Deactivated employee ${employee.employeeCode}`,
    });
    return NextResponse.json(employee);
  } catch {
    return NextResponse.json(
      { error: "Unable to deactivate employee" },
      { status: 500 }
    );
  }
}

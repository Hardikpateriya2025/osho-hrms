import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { employeeSchema } from "@/features/employees/employee.schema";
import {
  createEmployee,
  getEmployees,
} from "@/features/employees/employee.service";
import { logAudit } from "@/lib/audit";

export async function GET(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const search = new URL(request.url).searchParams.get("search")?.trim();

  const employees = await getEmployees(search || undefined);

  return NextResponse.json(employees);
}

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json();
    const data = employeeSchema.parse(body);
    const employee = await createEmployee(data);

    await logAudit({
      user: session.user,
      action: "CREATE",
      entity: "Employee",
      entityId: employee.id,
      summary: `Created employee ${employee.employeeCode} (${employee.firstName} ${employee.lastName})`,
    });

    return NextResponse.json(employee, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.issues },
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
        { error: "Employee code or email already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Unable to create employee" },
      { status: 500 }
    );
  }
}

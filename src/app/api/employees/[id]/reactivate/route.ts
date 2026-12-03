import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { reactivateEmployee } from "@/features/employees/employee.service";
import { logAudit } from "@/lib/audit";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_: Request, { params }: RouteContext) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const employee = await reactivateEmployee(id);

    await logAudit({
      user: session.user,
      action: "REACTIVATE",
      entity: "Employee",
      entityId: id,
      summary: `Reactivated employee ${employee.employeeCode}`,
    });
    return NextResponse.json(employee);
  } catch {
    return NextResponse.json(
      { error: "Unable to reactivate employee" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { reviewLeaveSchema } from "@/features/leaves/leave.schema";
import { reviewLeaveRequest } from "@/features/leaves/leave.service";
import { logAudit } from "@/lib/audit";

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
    const data = reviewLeaveSchema.parse(body);

    const leave = await reviewLeaveRequest(id, session.user.id, data);

    if (!leave) {
      return NextResponse.json(
        { error: "Request not found or already reviewed." },
        { status: 409 }
      );
    }

    await logAudit({
      user: session.user,
      action: `LEAVE_${data.status}`,
      entity: "LeaveRequest",
      entityId: id,
      summary: `${data.status === "APPROVED" ? "Approved" : "Rejected"} leave for ${leave.employee.employeeCode}`,
    });

    return NextResponse.json(leave);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.flatten() },
        { status: 400 }
      );
    }

    console.error("Review leave error:", error);
    return NextResponse.json(
      { error: "Unable to review leave request." },
      { status: 500 }
    );
  }
}

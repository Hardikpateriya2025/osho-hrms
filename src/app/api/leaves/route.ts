import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  createLeaveSchema,
} from "@/features/leaves/leave.schema";
import {
  createLeaveRequest,
  getLeaveRequests,
} from "@/features/leaves/leave.service";
import { logAudit } from "@/lib/audit";

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = request.nextUrl.searchParams.get("status") || undefined;

  if (status && !["PENDING", "APPROVED", "REJECTED"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const leaves = await getLeaveRequests(status);
  return NextResponse.json(leaves);
}

export async function POST(request: NextRequest) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body: unknown = await request.json();
    const data = createLeaveSchema.parse(body);
    const leave = await createLeaveRequest(data);

    await logAudit({
      user: session.user,
      action: "CREATE",
      entity: "LeaveRequest",
      entityId: leave.id,
      summary: `Leave request ${data.startDate} to ${data.endDate} for employee ${data.employeeId}`,
    });

    return NextResponse.json(leave, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.flatten() },
        { status: 400 }
      );
    }

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2003"
    ) {
      return NextResponse.json(
        { error: "Employee not found." },
        { status: 400 }
      );
    }

    console.error("Create leave error:", error);
    return NextResponse.json(
      { error: "Unable to create leave request." },
      { status: 500 }
    );
  }
}

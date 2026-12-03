import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { logAudit } from "@/lib/audit";

import { auth } from "@/auth";
import {
  attendanceSchema,
} from "@/features/attendance/attendance.schema";
import {
  getDailyAttendance,
  saveAttendance,
} from "@/features/attendance/attendance.service";

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const date = request.nextUrl.searchParams.get("date");

  if (!date) {
    return NextResponse.json(
      { error: "Date is required." },
      { status: 400 }
    );
  }

  try {
    const records = await getDailyAttendance(date);
    return NextResponse.json(records);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch attendance." },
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
    const data = attendanceSchema.parse(body);
    const record = await saveAttendance(data);

    await logAudit({
      user: session.user,
      action: "MARK",
      entity: "Attendance",
      entityId: record.id,
      summary: `Marked ${data.status} for employee ${data.employeeId} on ${data.date}`,
    });

    return NextResponse.json(record, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid attendance data.", details: error.issues },
        { status: 400 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2003"
    ) {
      return NextResponse.json(
        { error: "Employee not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: "Failed to save attendance." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { getSchedule } from "@/features/schedule/schedule.service";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    return NextResponse.json(await getSchedule());
  } catch (error) {
    return handleError(error, "Failed to load schedule.");
  }
}

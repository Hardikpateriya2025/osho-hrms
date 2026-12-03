import { NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { getAllocationHistory, getRooms } from "@/features/accommodation/accommodation.service";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const [rooms, history] = await Promise.all([getRooms(), getAllocationHistory()]);
    return NextResponse.json({ rooms, history });
  } catch (error) {
    return handleError(error, "Failed to load accommodation.");
  }
}

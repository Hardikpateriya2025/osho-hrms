import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { createRoomSchema } from "@/features/accommodation/accommodation.schema";
import { createRoom } from "@/features/accommodation/accommodation.service";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const data = createRoomSchema.parse(await request.json());
    const room = await createRoom(data);

    await logAudit({
      user,
      action: "CREATE",
      entity: "Room",
      entityId: room.id,
      summary: `Created room ${room.name} with ${data.bedCount} bed(s)`,
    });

    return NextResponse.json(room, { status: 201 });
  } catch (error) {
    return handleError(error, "Failed to create room.");
  }
}

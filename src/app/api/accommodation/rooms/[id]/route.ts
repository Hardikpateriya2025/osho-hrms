import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, handleError, unauthorized } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { updateRoomSchema } from "@/features/accommodation/accommodation.schema";
import { updateRoom } from "@/features/accommodation/accommodation.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  try {
    const { id } = await params;
    const data = updateRoomSchema.parse(await request.json());
    const room = await updateRoom(id, data);

    await logAudit({
      user,
      action: "UPDATE",
      entity: "Room",
      entityId: id,
      summary: `Updated room ${room.name}${data.addBeds ? ` (+${data.addBeds} beds)` : ""}${
        data.isActive !== undefined ? ` (${data.isActive ? "activated" : "deactivated"})` : ""
      }`,
    });

    return NextResponse.json(room);
  } catch (error) {
    return handleError(error, "Failed to update room.");
  }
}

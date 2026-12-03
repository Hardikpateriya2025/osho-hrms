import { NextRequest, NextResponse } from "next/server";
import { forbidden, getSessionUser, handleError, unauthorized } from "@/lib/api";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.role !== "ADMIN") return forbidden();

  const params = request.nextUrl.searchParams;
  const entity = params.get("entity")?.slice(0, 50) || undefined;
  const search = params.get("search")?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = 50;

  const where = {
    entity,
    ...(search
      ? {
          OR: [
            { summary: { contains: search, mode: "insensitive" as const } },
            { adminName: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  try {
    const [logs, total, entities] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        distinct: ["entity"],
        select: { entity: true },
        orderBy: { entity: "asc" },
      }),
    ]);

    return NextResponse.json({
      logs,
      total,
      page,
      pageSize,
      entities: entities.map((e) => e.entity),
    });
  } catch (error) {
    return handleError(error, "Failed to load audit logs.");
  }
}

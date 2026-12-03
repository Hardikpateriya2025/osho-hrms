import { prisma } from "@/lib/db/prisma";

type AuditUser = {
  id?: string | null;
  name?: string | null;
  email?: string | null;
};

export type AuditEntry = {
  user: AuditUser | undefined;
  action: string;
  entity: string;
  entityId?: string | null;
  summary: string;
};

/**
 * Records an audit log entry. Never throws: a failed audit write must not
 * break the business operation that already succeeded.
 */
export async function logAudit(entry: AuditEntry) {
  try {
    await prisma.auditLog.create({
      data: {
        adminId: entry.user?.id ?? null,
        adminName: entry.user?.name || entry.user?.email || "System",
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        summary: entry.summary.slice(0, 500),
      },
    });
  } catch (error) {
    console.error("Audit log write failed:", error);
  }
}

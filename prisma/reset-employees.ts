import "dotenv/config";
import { PrismaClient } from "@prisma/client";

/**
 * DANGER: permanently deletes ALL employees and everything attached to them
 * (attendance, leave, payroll, salary, schedule, documents, assets, accommodation
 * allocations, onboarding / offboarding). Admin logins, departments, rooms,
 * beds, assets and audit logs are kept.
 *
 * It does nothing unless you run it with CONFIRM=yes:
 *   CONFIRM=yes npx tsx prisma/reset-employees.ts
 */
const prisma = new PrismaClient();

async function main() {
  const host = (process.env.DATABASE_URL ?? "").split("@")[1]?.split("/")[0] ?? "unknown";
  const count = await prisma.employee.count();
  console.log(`Database host: ${host}`);
  console.log(`Employees currently in this database: ${count}`);

  if (process.env.CONFIRM !== "yes") {
    console.log("Nothing deleted. Re-run with CONFIRM=yes to delete all employees.");
    return;
  }

  await prisma.$transaction([
    prisma.payroll.deleteMany(),
    prisma.attendance.deleteMany(),
    prisma.leaveRequest.deleteMany(),
    prisma.salaryHistory.deleteMany(),
    prisma.salaryStructure.deleteMany(),
    prisma.employmentHistory.deleteMany(),
    prisma.employeeDocument.deleteMany(),
    prisma.onboarding.deleteMany(),
    prisma.offboarding.deleteMany(),
    prisma.assetAssignment.deleteMany(),
    prisma.bedAllocation.deleteMany(),
    prisma.employeeSchedule.deleteMany(),
    prisma.employee.updateMany({ data: { reportingManagerId: null } }),
    prisma.employee.deleteMany(),
  ]);

  console.log(`Deleted ${count} employees and all their records.`);
}

main()
  .catch((error: unknown) => {
    console.error("Reset failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

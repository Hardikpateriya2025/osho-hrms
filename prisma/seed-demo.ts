import "dotenv/config";
import { PrismaClient } from "@prisma/client";

/**
 * Optional demo data so every screen has something to show.
 * Safe to re-run: uses upserts / skips existing records.
 * Run with: npm run seed:demo
 */
const prisma = new PrismaClient();

const departments = [
  { name: "Administration", code: "ADM" },
  { name: "Kitchen", code: "KIT" },
  { name: "Housekeeping", code: "HSK" },
  { name: "Reception", code: "REC" },
];

const shifts = [
  { name: "Morning", startTime: "06:00", endTime: "14:00" },
  { name: "Evening", startTime: "14:00", endTime: "22:00" },
];

const people = [
  ["Aarav", "Sharma", "Administration", "Office Manager", 32000],
  ["Meera", "Joshi", "Kitchen", "Head Cook", 28000],
  ["Rohan", "Negi", "Kitchen", "Kitchen Helper", 18000],
  ["Kavya", "Rawat", "Housekeeping", "Supervisor", 22000],
  ["Dev", "Bisht", "Housekeeping", "Attendant", 16000],
  ["Isha", "Thakur", "Reception", "Front Desk", 24000],
] as const;

async function main() {
  const deptIds = new Map<string, string>();
  for (const d of departments) {
    const dept = await prisma.department.upsert({
      where: { name: d.name },
      update: {},
      create: d,
    });
    deptIds.set(d.name, dept.id);
  }

  const shiftIds: string[] = [];
  for (const s of shifts) {
    const shift = await prisma.shift.upsert({
      where: { name: s.name },
      update: {},
      create: s,
    });
    shiftIds.push(shift.id);
  }

  const joined = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1));

  for (const [i, [firstName, lastName, dept, designation, salary]] of people.entries()) {
    const employeeCode = `OH-${String(i + 1).padStart(3, "0")}`;
    const employee = await prisma.employee.upsert({
      where: { employeeCode },
      update: {},
      create: {
        employeeCode,
        firstName,
        lastName,
        email: `${firstName}.${lastName}@example.com`.toLowerCase(),
        designation,
        dateOfJoining: joined,
        departmentId: deptIds.get(dept)!,
        shiftId: shiftIds[i % shiftIds.length],
      },
    });

    await prisma.salaryStructure.upsert({
      where: { employeeId: employee.id },
      update: {},
      create: { employeeId: employee.id, monthlySalary: salary },
    });
  }

  for (const [name, building, beds] of [
    ["R-101", "Main Block", 2],
    ["R-102", "Main Block", 3],
    ["R-201", "Annex", 2],
  ] as const) {
    const exists = await prisma.room.findUnique({ where: { name } });
    if (exists) continue;
    await prisma.room.create({
      data: {
        name,
        building,
        beds: { create: Array.from({ length: beds }, (_, i) => ({ label: `B${i + 1}` })) },
      },
    });
  }

  console.log("Demo data ready: 4 departments, 2 shifts, 6 employees with salaries, 3 rooms.");
}

main()
  .catch((error: unknown) => {
    console.error("Demo seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import "dotenv/config";
import { PrismaClient } from "@prisma/client";

/**
 * Adds the 11 employees from the printed schedule sheet, with their departments
 * and timings. Safe to re-run: existing employees and schedules are left
 * untouched (nothing you edited later is overwritten).
 *
 * Run with: npx tsx prisma/seed-schedule.ts
 */
const prisma = new PrismaClient();

type Person = {
  code: string;
  first: string;
  last: string;
  department: string;
  inTime: string | null; // 24h HH:MM
  outTime: string | null;
  lunchMinutes: number;
};

const people: Person[] = [
  { code: "OH-101", first: "Kiran", last: "", department: "Laundry", inTime: "09:00", outTime: "18:00", lunchMinutes: 30 },
  { code: "OH-102", first: "Asha", last: "", department: "Tailor", inTime: "08:00", outTime: "17:30", lunchMinutes: 30 },
  { code: "OH-103", first: "Neeraj", last: "", department: "House Keeping", inTime: null, outTime: null, lunchMinutes: 0 },
  { code: "OH-104", first: "Sunita", last: "", department: "House Keeping", inTime: "09:00", outTime: "13:00", lunchMinutes: 0 },
  { code: "OH-105", first: "Vijay", last: "Kapoor", department: "House Keeping", inTime: "08:00", outTime: "18:00", lunchMinutes: 60 },
  { code: "OH-106", first: "Mamta", last: "", department: "House Keeping", inTime: "09:00", outTime: "17:00", lunchMinutes: 30 },
  { code: "OH-107", first: "Rajni", last: "", department: "Kitchen", inTime: "08:30", outTime: "17:30", lunchMinutes: 30 },
  { code: "OH-108", first: "Sarbjeet", last: "", department: "House Keeping", inTime: "08:30", outTime: "17:30", lunchMinutes: 30 },
  { code: "OH-109", first: "Reena", last: "", department: "House Keeping", inTime: "08:30", outTime: "17:30", lunchMinutes: 30 },
  { code: "OH-110", first: "Neetu", last: "", department: "House Keeping", inTime: "09:00", outTime: "17:00", lunchMinutes: 30 },
  { code: "OH-111", first: "Binu", last: "", department: "Kitchen", inTime: "08:00", outTime: "17:30", lunchMinutes: 30 },
];

async function main() {
  const departmentIds = new Map<string, string>();
  for (const name of new Set(people.map((p) => p.department))) {
    const department = await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    departmentIds.set(name, department.id);
  }

  // Joining date is a placeholder (not on the sheet): edit it on the Employees page.
  const dateOfJoining = new Date("2026-01-01T00:00:00.000Z");
  let createdEmployees = 0;
  let createdSchedules = 0;

  for (const person of people) {
    const existing = await prisma.employee.findUnique({
      where: { employeeCode: person.code },
    });

    const employee =
      existing ??
      (await prisma.employee.create({
        data: {
          employeeCode: person.code,
          firstName: person.first,
          lastName: person.last,
          designation: person.department,
          dateOfJoining,
          departmentId: departmentIds.get(person.department)!,
        },
      }));
    if (!existing) createdEmployees++;

    const hasSchedule = await prisma.employeeSchedule.findUnique({
      where: { employeeId: employee.id },
    });
    if (!hasSchedule) {
      await prisma.employeeSchedule.create({
        data: {
          employeeId: employee.id,
          inTime: person.inTime,
          outTime: person.outTime,
          lunchMinutes: person.lunchMinutes,
        },
      });
      createdSchedules++;
    }
  }

  console.log(
    `Done: ${createdEmployees} employees and ${createdSchedules} schedules created ` +
      `(${people.length - createdEmployees} employees already existed).`
  );
}

main()
  .catch((error: unknown) => {
    console.error("Schedule seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

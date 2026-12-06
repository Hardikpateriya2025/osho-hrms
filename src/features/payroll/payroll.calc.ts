/** Holidays (absent / half-day / approved-leave days) each employee gets free every month. */
export const FREE_HOLIDAYS_PER_MONTH = 4;

export type PayrollCalcInput = {
  monthlySalary: number;
  daysInMonth: number;
  /** Days of the month the employee was employed (joining / leaving aware). */
  eligibleDays: number;
  /** Holidays taken in the month: absent = 1, half day = 0.5, approved leave = 1. */
  holidaysTaken: number;
  bonus?: number;
  otherDeduction?: number;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Pay rules:
 *  - Salary is monthly; one day's pay = salary / calendar days of the month.
 *  - The first FREE_HOLIDAYS_PER_MONTH (4) holidays in a month are free.
 *    From the 5th onwards, one day's pay is deducted per holiday
 *    (e.g. 15000 salary, 30-day month, 5 holidays -> 500 deducted).
 *  - Days before joining / after leaving are unpaid.
 */
export function computePayroll(input: PayrollCalcInput) {
  const bonus = input.bonus ?? 0;
  const otherDeduction = input.otherDeduction ?? 0;
  const ineligibleDays = input.daysInMonth - input.eligibleDays;
  const deductibleHolidays = Math.max(
    0,
    input.holidaysTaken - FREE_HOLIDAYS_PER_MONTH
  );
  const unpaidDays = Math.min(input.daysInMonth, ineligibleDays + deductibleHolidays);
  const payableDays = Math.max(0, input.daysInMonth - unpaidDays);
  const perDay = input.monthlySalary / input.daysInMonth;
  const absenceDeduction = round2(perDay * unpaidDays);
  const net = Math.max(
    0,
    round2(input.monthlySalary - absenceDeduction + bonus - otherDeduction)
  );

  return {
    payableDays,
    grossSalary: round2(input.monthlySalary),
    absenceDeduction,
    netSalary: net,
  };
}

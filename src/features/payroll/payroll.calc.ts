export type PayrollCalcInput = {
  monthlySalary: number;
  daysInMonth: number;
  /** Days of the month the employee was employed (joining / leaving aware). */
  eligibleDays: number;
  absentDays: number;
  halfDays: number;
  bonus?: number;
  otherDeduction?: number;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Pay rules (placeholder until the senior confirms the real ones):
 *  - Salary is monthly and divided by the calendar days of the month.
 *  - Each ABSENT day loses one day's pay, each HALF_DAY loses half a day.
 *  - Days before joining / after leaving are unpaid.
 *  - Unmarked days and approved leave are treated as paid.
 */
export function computePayroll(input: PayrollCalcInput) {
  const bonus = input.bonus ?? 0;
  const otherDeduction = input.otherDeduction ?? 0;
  const ineligibleDays = input.daysInMonth - input.eligibleDays;
  const unpaidDays = Math.min(
    input.daysInMonth,
    ineligibleDays + input.absentDays + input.halfDays * 0.5
  );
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

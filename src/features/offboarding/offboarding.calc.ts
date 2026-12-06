const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type SettlementInput = {
  pendingSalary: number;
  perDay: number;
  unusedLeaveDays: number;
  noticePeriodDays: number;
  noticeServedDays: number;
  otherAdditions: number;
  otherDeductions: number;
};

/**
 * Full & final settlement:
 *   pending salary + leave encashment + other additions
 *   - notice-period recovery - other deductions
 * Leave encashment = unused leave days x one day's pay.
 * Notice recovery  = unserved notice days x one day's pay.
 */
export function computeSettlement(i: SettlementInput) {
  const leaveEncashment = round2(i.unusedLeaveDays * i.perDay);
  const shortfall = Math.max(0, i.noticePeriodDays - i.noticeServedDays);
  const noticeRecovery = round2(shortfall * i.perDay);
  const netSettlement = round2(
    i.pendingSalary + leaveEncashment + i.otherAdditions - noticeRecovery - i.otherDeductions
  );
  return {
    pendingSalary: round2(i.pendingSalary),
    leaveEncashment,
    noticeRecovery,
    netSettlement,
  };
}

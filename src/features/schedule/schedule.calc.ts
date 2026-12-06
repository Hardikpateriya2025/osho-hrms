export function toMinutes(time: string | null | undefined) {
  if (!time) return null;
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

/** Total hours (in to out) and final working hours (lunch removed). Null when timing is missing. */
export function computeHours(
  inTime: string | null | undefined,
  outTime: string | null | undefined,
  lunchMinutes: number
) {
  const start = toMinutes(inTime);
  const end = toMinutes(outTime);
  if (start === null || end === null) return { total: null, final: null };

  let span = end - start;
  if (span <= 0) span += 24 * 60; // shift crossing midnight
  const total = span / 60;
  const final = Math.max(0, (span - lunchMinutes) / 60);
  return { total, final };
}

export function formatTime12(time: string | null | undefined) {
  const minutes = toMinutes(time);
  if (minutes === null) return "";
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function lunchLabel(minutes: number) {
  if (minutes === 0) return "-";
  if (minutes === 30) return "Half Hour";
  if (minutes === 60) return "1 Hour";
  return `${minutes} min`;
}

export const formatHours = (value: number | null) =>
  value === null ? "Timing not given" : value.toFixed(2);

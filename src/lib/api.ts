import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";

export async function getSessionUser() {
  const session = await auth();
  return session?.user?.id ? session.user : null;
}

export function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

/** Error carrying an HTTP status and a user-facing message. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function handleError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      {
        error: first ? `${first.path.join(".") || "Input"}: ${first.message}` : "Validation failed",
        details: error.issues,
      },
      { status: 400 }
    );
  }

  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : "";

  if (code === "P2002") {
    return NextResponse.json({ error: "A record with these details already exists." }, { status: 409 });
  }
  if (code === "P2003") {
    return NextResponse.json({ error: "Referenced record not found." }, { status: 400 });
  }
  if (code === "P2025") {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  console.error(fallback, error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

export const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;

export const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function toUtcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

/** First day (inclusive) and first day of next month (exclusive), in UTC. */
export function monthRange(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, mon - 1, 1));
  const end = new Date(Date.UTC(year, mon, 1));
  const daysInMonth = Math.round((end.getTime() - start.getTime()) / 86400000);
  return { start, end, daysInMonth };
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Today's date (YYYY-MM-DD) in India Standard Time. */
export function todayIST() {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function currentMonth() {
  return todayIST().slice(0, 7);
}

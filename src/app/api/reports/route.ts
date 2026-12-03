import { NextRequest, NextResponse } from "next/server";
import { currentMonth, getSessionUser, handleError, unauthorized, monthPattern } from "@/lib/api";
import { buildReport, reportToCsv, reportTypes, type ReportType } from "@/features/reports/reports.service";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const params = request.nextUrl.searchParams;
  const type = params.get("type") ?? "headcount";
  const month = params.get("month") || currentMonth();

  if (!reportTypes.includes(type as ReportType)) {
    return NextResponse.json({ error: "Invalid report type." }, { status: 400 });
  }
  if (!monthPattern.test(month)) {
    return NextResponse.json({ error: "Month must be YYYY-MM." }, { status: 400 });
  }

  try {
    const report = await buildReport(type as ReportType, month);

    if (params.get("format") === "csv") {
      return new NextResponse(reportToCsv(report), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${type}-${month}.csv"`,
        },
      });
    }

    return NextResponse.json(report);
  } catch (error) {
    return handleError(error, "Failed to build report.");
  }
}

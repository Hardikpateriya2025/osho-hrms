import { redirect } from "next/navigation";

// Shifts were replaced by the Schedule section.
export default function ShiftsPage() {
  redirect("/schedule");
}

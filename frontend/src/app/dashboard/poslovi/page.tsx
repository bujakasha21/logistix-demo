import { redirect } from "next/navigation";

// Agreed jobs now live under Ture
export default function Page() {
  redirect("/dashboard/ture?prikaz=dogovoreno");
}

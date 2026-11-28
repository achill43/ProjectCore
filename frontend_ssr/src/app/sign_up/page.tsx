import type { Metadata } from "next";
import SignUp from "@/views/SignUp";

export const metadata: Metadata = { title: "Реєстрація" };

export default function Page() {
  return <SignUp />;
}

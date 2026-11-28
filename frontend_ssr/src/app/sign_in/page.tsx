import type { Metadata } from "next";
import SignIn from "@/views/SignIn";

export const metadata: Metadata = { title: "Вхід" };

export default function Page() {
  return <SignIn />;
}

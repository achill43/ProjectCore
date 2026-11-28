import type { Metadata } from "next";
import AuthGate from "@/components/AuthGate";
import Profile from "@/views/Profile";

export const metadata: Metadata = { title: "Профіль" };

export default function Page() {
  return (
    <AuthGate>
      <Profile />
    </AuthGate>
  );
}

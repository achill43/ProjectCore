import type { Metadata } from "next";
import ConfirmPhoneNumber from "@/views/ConfirmPhoneNumber";

export const metadata: Metadata = { title: "Підтвердження номеру телефону" };

// The sign-up page passes the number it just registered as ?phone_number=…,
// so the confirmation form comes prefilled.
export default async function Page({ searchParams }: PageProps<"/confirm_phone">) {
  const { phone_number } = await searchParams;
  return (
    <ConfirmPhoneNumber
      initialPhoneNumber={typeof phone_number === "string" ? phone_number : ""}
    />
  );
}

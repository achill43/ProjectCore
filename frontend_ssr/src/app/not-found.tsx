import type { Metadata } from "next";
import NotFound from "@/views/NotFound";

export const metadata: Metadata = { title: "Сторінка не існує" };

export default function NotFoundPage() {
  return <NotFound />;
}

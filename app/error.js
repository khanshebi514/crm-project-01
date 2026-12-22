"use client";

import ErrorScreen from "@/components/ui/ErrorScreen";

export default function AppError({ error, retry }) {
  return <ErrorScreen error={error} retry={retry} />;
}

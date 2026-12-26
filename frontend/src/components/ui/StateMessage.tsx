import type { ReactNode } from "react";

export function StateMessage({
  title,
  children,
  testId,
  tone = "neutral",
}: {
  title: string;
  children?: ReactNode;
  testId: string;
  tone?: "neutral" | "error";
}) {
  const color =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-900"
      : "border-slate-200 bg-white text-slate-800";
  return (
    <div className={`rounded-lg border p-6 text-center ${color}`} data-testid={testId} role={tone === "error" ? "alert" : undefined}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mt-2 text-sm">{children}</div>}
    </div>
  );
}

import { useState } from "react";
export function useSaved() {
  const [saved, set] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("roam:saved") ?? "[]"),
  );
  function toggle(id: string) {
    const next = saved.includes(id)
      ? saved.filter((item) => item !== id)
      : [...saved, id];
    localStorage.setItem("roam:saved", JSON.stringify(next));
    set(next);
  }
  return { saved, toggle };
}

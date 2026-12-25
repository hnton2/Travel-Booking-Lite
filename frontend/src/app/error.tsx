"use client";

import { useEffect } from "react";
import { StateMessage } from "@/components/ui/StateMessage";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StateMessage title="Không tải được dữ liệu" tone="error" testId="error-state">
      <p>Máy chủ TravelMate đang không phản hồi. Vui lòng thử lại sau ít phút.</p>
      <button type="button" onClick={() => retry()} className="mt-4 rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white" data-testid="error-retry">
        Thử lại
      </button>
    </StateMessage>
  );
}

import Link from "next/link";
import { StateMessage } from "@/components/ui/StateMessage";

export default function NotFound() {
  return (
    <StateMessage title="Không tìm thấy trang" testId="not-found">
      <Link href="/" className="text-sky-700 hover:underline">Về trang chủ</Link>
    </StateMessage>
  );
}

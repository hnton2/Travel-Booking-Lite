import Link from "next/link";
import { StateMessage } from "@/components/ui/StateMessage";

export default function BookingNotFound() {
  return (
    <StateMessage title="Không tìm thấy booking" testId="booking-not-found">
      <p>Kiểm tra lại mã booking, ví dụ BK-1001.</p>
      <Link href="/bookings" className="mt-2 inline-block text-sky-700 hover:underline">Tra cứu lại</Link>
    </StateMessage>
  );
}

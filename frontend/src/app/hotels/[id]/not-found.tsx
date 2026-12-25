import Link from "next/link";
import { StateMessage } from "@/components/ui/StateMessage";

export default function HotelNotFound() {
  return (
    <StateMessage title="Không tìm thấy khách sạn" testId="hotel-not-found">
      <Link href="/hotels" className="text-sky-700 hover:underline">Xem danh sách khách sạn</Link>
    </StateMessage>
  );
}

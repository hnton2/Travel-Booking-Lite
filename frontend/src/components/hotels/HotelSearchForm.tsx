import Form from "next/form";
import type { HotelSearch } from "@/lib/api/types";

const input =
  "w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600";

export function HotelSearchForm({ defaults = {} }: { defaults?: HotelSearch }) {
  return (
    <Form
      action="/hotels"
      className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
      data-testid="search-form"
    >
      <label className="text-sm">
        <span className="mb-1 block font-medium text-slate-700">Thành phố</span>
        <input name="city" defaultValue={defaults.city} placeholder="Ví dụ: Đà Nẵng" className={input} data-testid="search-city" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-slate-700">Giá từ (VND)</span>
        <input name="minPrice" type="number" min={0} step={10000} defaultValue={defaults.minPrice} className={input} data-testid="search-min-price" />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-slate-700">Giá đến (VND)</span>
        <input name="maxPrice" type="number" min={0} step={10000} defaultValue={defaults.maxPrice} className={input} data-testid="search-max-price" />
      </label>
      <button type="submit" className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800" data-testid="search-submit">
        Tìm kiếm
      </button>
    </Form>
  );
}

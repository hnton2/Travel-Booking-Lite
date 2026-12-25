import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createBooking } from "@/lib/actions/bookings";
import { BookingFlow } from "./BookingFlow";

jest.mock("@/lib/actions/bookings", () => ({ createBooking: jest.fn() }));
const createBookingMock = jest.mocked(createBooking);

const hotel = { id: "HT-001", name: "Sea View", pricePerNight: 950000 };

async function fillValidStay(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByTestId("book-checkin"), "2027-01-05");
  await user.type(screen.getByTestId("book-checkout"), "2027-01-07");
  await user.type(screen.getByTestId("book-guest-name"), "Nguyễn Văn An");
  await user.type(screen.getByTestId("book-guest-email"), "an@example.com");
}

function submittedKeys(): string[] {
  return createBookingMock.mock.calls.map(([, formData]) => String(formData.get("idempotencyKey")));
}

beforeEach(() => {
  createBookingMock.mockReset();
  createBookingMock.mockResolvedValue({ status: "error", code: "NETWORK_ERROR", message: "Không kết nối được" });
  let n = 0;
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: { randomUUID: () => `key-${++n}` },
  });
});

describe("BookingFlow", () => {
  it("shows field errors and stays on the form when input is invalid", async () => {
    const user = userEvent.setup();
    render(<BookingFlow hotel={hotel} today="2026-12-25" />);
    await user.click(screen.getByTestId("booking-continue"));
    expect(screen.getByTestId("book-checkin-error")).toBeInTheDocument();
    expect(screen.getByTestId("book-guest-email-error")).toBeInTheDocument();
    expect(screen.queryByTestId("booking-review")).not.toBeInTheDocument();
  });

  it("shows the total on review and creates nothing before confirmation", async () => {
    const user = userEvent.setup();
    render(<BookingFlow hotel={hotel} today="2026-12-25" />);
    await fillValidStay(user);
    await user.click(screen.getByTestId("booking-continue"));

    expect(screen.getByTestId("review-nights")).toHaveTextContent("2 đêm");
    expect(screen.getByTestId("review-total").textContent?.replace(/\s/g, " ")).toBe("1.900.000 ₫");
    expect(createBookingMock).not.toHaveBeenCalled();

    await user.click(screen.getByTestId("booking-confirm"));
    await waitFor(() => expect(createBookingMock).toHaveBeenCalledTimes(1));
    const formData = createBookingMock.mock.calls[0][1];
    expect(Object.fromEntries(formData)).toMatchObject({
      hotelId: "HT-001",
      checkIn: "2027-01-05",
      checkOut: "2027-01-07",
      guestEmail: "an@example.com",
    });
    expect(await screen.findByTestId("form-error")).toHaveTextContent("Không kết nối được");
  });

  it("reuses the Idempotency-Key on retry and makes a new one when details change", async () => {
    const user = userEvent.setup();
    render(<BookingFlow hotel={hotel} today="2026-12-25" />);
    await fillValidStay(user);
    await user.click(screen.getByTestId("booking-continue"));
    await user.click(screen.getByTestId("booking-confirm"));
    await screen.findByTestId("form-error");
    await user.click(screen.getByTestId("booking-confirm"));
    await waitFor(() => expect(createBookingMock).toHaveBeenCalledTimes(2));

    // Going back without changes keeps the same attempt.
    await user.click(screen.getByTestId("booking-back"));
    await user.click(screen.getByTestId("booking-continue"));
    await user.click(screen.getByTestId("booking-confirm"));
    await waitFor(() => expect(createBookingMock).toHaveBeenCalledTimes(3));

    // Changing the stay is a new attempt.
    await user.click(screen.getByTestId("booking-back"));
    await user.clear(screen.getByTestId("book-checkout"));
    await user.type(screen.getByTestId("book-checkout"), "2027-01-08");
    await user.click(screen.getByTestId("booking-continue"));
    await user.click(screen.getByTestId("booking-confirm"));
    await waitFor(() => expect(createBookingMock).toHaveBeenCalledTimes(4));

    expect(submittedKeys()).toEqual(["key-1", "key-1", "key-1", "key-2"]);
  });
});

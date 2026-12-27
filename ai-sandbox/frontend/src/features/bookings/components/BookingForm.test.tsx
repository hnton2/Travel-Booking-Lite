import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { BookingForm } from "./BookingForm";
import { book } from "../api/book";
vi.mock("../api/book", () => ({ book: vi.fn() }));
it("requires valid inputs and displays the confirmed stay", async () => {
  vi.mocked(book).mockResolvedValue({ id: "ABC", nights: 2, totalPrice: 200 });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingForm hotelId="HT-001" rate={100} />
    </QueryClientProvider>,
  );
  await user.click(screen.getByRole("button"));
  expect(book).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText(/Check-in/), "2099-03-01");
  await user.type(screen.getByLabelText(/Check-out/), "2099-03-03");
  await user.type(screen.getByLabelText(/Full name/), "Guest");
  await user.type(screen.getByLabelText(/Email/), "test@example.com");
  await user.click(screen.getByRole("button"));
  expect((await screen.findByRole("status")).textContent).toContain("ABC");
});

import { isApiErrorBody, splitDetails, toApiError } from "./errors";

describe("splitDetails", () => {
  it("puts lines that start with a booking field next to that field", () => {
    const { fieldErrors, other } = splitDetails([
      "guestEmail must be an email",
      "checkIn must not be before today (2026-12-25)",
      "something else",
    ]);
    expect(fieldErrors).toEqual({
      guestEmail: "guestEmail must be an email",
      checkIn: "checkIn must not be before today (2026-12-25)",
    });
    expect(other).toEqual(["something else"]);
  });

  it("does not confuse checkIn with a longer word", () => {
    expect(splitDetails(["checkInX is odd"]).other).toEqual(["checkInX is odd"]);
  });
});

describe("toApiError", () => {
  it("keeps the backend code and message", () => {
    const error = toApiError(404, { statusCode: 404, code: "HOTEL_NOT_FOUND", message: "Không có" });
    expect(error.code).toBe("HOTEL_NOT_FOUND");
    expect(error.status).toBe(404);
  });

  it("falls back when the body is not an API error", () => {
    expect(isApiErrorBody("oops")).toBe(false);
    expect(toApiError(502, "oops").code).toBe("HTTP_ERROR");
  });
});

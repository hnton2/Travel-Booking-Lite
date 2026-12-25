import { sameStay, validateStay } from "./booking-validation";

const TODAY = "2026-12-25";
const valid = { checkIn: "2027-01-05", checkOut: "2027-01-07", guestName: "An", guestEmail: "an@example.com" };

describe("validateStay", () => {
  it("accepts a valid stay", () => {
    expect(validateStay(valid, TODAY)).toEqual({});
  });

  it("accepts check-in today", () => {
    expect(validateStay({ ...valid, checkIn: TODAY }, TODAY)).toEqual({});
  });

  it("rejects check-in in the past and check-out not after check-in", () => {
    const errors = validateStay({ ...valid, checkIn: "2026-12-24", checkOut: "2026-12-24" }, TODAY);
    expect(errors.checkIn).toBeDefined();
    expect(errors.checkOut).toBeDefined();
  });

  it("requires name and a valid email", () => {
    const errors = validateStay({ ...valid, guestName: "  ", guestEmail: "an@" }, TODAY);
    expect(Object.keys(errors).sort()).toEqual(["guestEmail", "guestName"]);
  });
});

describe("sameStay", () => {
  it("ignores surrounding spaces", () => {
    expect(sameStay(valid, { ...valid, guestName: " An " })).toBe(true);
    expect(sameStay(valid, { ...valid, checkOut: "2027-01-08" })).toBe(false);
  });
});

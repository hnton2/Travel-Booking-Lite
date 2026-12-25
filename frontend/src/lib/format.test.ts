import { formatDate, formatVnd, nightsBetween, todayInVietnam } from "./format";

describe("format", () => {
  it("formats VND without decimals", () => {
    expect(formatVnd(950000).replace(/\s/g, " ")).toBe("950.000 ₫");
  });

  it("formats a date-only string without shifting the day", () => {
    expect(formatDate("2027-01-05")).toBe("05/01/2027");
  });

  it("counts nights across a month end", () => {
    expect(nightsBetween("2027-01-30", "2027-02-02")).toBe(3);
  });

  it("returns 0 nights for missing or reversed dates", () => {
    expect(nightsBetween("", "2027-02-02")).toBe(0);
    expect(nightsBetween("2027-02-02", "2027-02-01")).toBe(0);
  });

  it("uses Vietnam time for today", () => {
    // 18:00 UTC on 31 Dec is already 1 Jan in Vietnam (UTC+7).
    expect(todayInVietnam(new Date("2026-12-31T18:00:00Z"))).toBe("2027-01-01");
  });
});

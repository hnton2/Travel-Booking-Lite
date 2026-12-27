import { z } from "zod";
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(
    new Date(),
  );
export const schema = z
  .object({
    guestName: z.string().trim().min(1, "Enter your name").max(100),
    guestEmail: z.email(),
    checkIn: z.iso
      .date()
      .refine((date) => date >= today(), "Choose today or later"),
    checkOut: z.iso.date(),
  })
  .refine((v) => v.checkOut > v.checkIn, {
    path: ["checkOut"],
    message: "Check out after arrival",
  });
export type Guest = z.infer<typeof schema>;

export const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "VND" }).format(
    amount,
  );

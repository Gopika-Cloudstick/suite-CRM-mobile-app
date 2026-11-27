import type { Sale } from "../types/sale.types";

export const saleTotal = (s: Sale) => s.items.reduce((t, i) => t + i[1] * i[2], 0);

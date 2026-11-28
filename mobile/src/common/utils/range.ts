import { TODAY } from "@/common/config/appConfig";
import { addDays } from "@/common/utils/format";

const DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };

/** The first day of a range chip ("today", "7d", "30d", "month", "90d"); every range ends today. */
export const rangeFrom = (range: string) =>
	range === "today" ? TODAY : range === "month" ? TODAY.slice(0, 8) + "01" : addDays(TODAY, 1 - (DAYS[range] ?? 7));

export const inRange = (range: string, date: string) => date >= rangeFrom(range) && date <= TODAY;

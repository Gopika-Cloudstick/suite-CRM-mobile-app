import { TODAY } from "@/common/config/appConfig";

export const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const dfmt = (iso?: string | null) => {
	if (!iso) return "-";
	const head = String(iso).slice(0, 10);
	// Anything that is not a real YYYY-MM-DD (e.g. the "Total" label of a totals row) is shown as it came, never "undefined".
	if (!/^\d{4}-\d{2}-\d{2}$/.test(head) || !MONTHS[+head.slice(5, 7) - 1]) return String(iso);
	const [y, m, d] = head.split("-");
	return `${d} ${MONTHS[+m - 1]} ${y}`;
};

export const dshort = (iso?: string | null) => dfmt(iso).slice(0, 6);

export const longDate = (iso: string) => {
	const [y, m, d] = iso.split("-").map(Number);
	const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
	return `${DAYS[dow]}, ${d} ${MONTHS_LONG[m - 1]}`;
};

export const tfmt = (t?: string) => {
	if (!t) return "";
	const [h, m] = t.split(":");
	const n = +h;
	return `${n % 12 || 12}:${m} ${n < 12 ? "AM" : "PM"}`;
};

export const titleCase = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

// Names are capitalised word by word as they are typed ("priya sharma" -> "Priya Sharma"), like the website.
export const toTitleCase = (s: string) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_m, space: string, ch: string) => space + ch.toUpperCase());

export const initials = (n: string) => n.split(" ").map((w) => w[0]).slice(0, 2).join("");

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export const addDays = (iso: string, n: number) => {
	const d = new Date(iso + "T00:00:00Z");
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
};

export const dayWord = (iso: string, t?: string) =>
	(iso === TODAY ? "today" : iso === addDays(TODAY, 1) ? "tomorrow" : dshort(iso)) + (t ? ", " + tfmt(t) : "");

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export const nowStamp = () => `${TODAY} ${new Date().toTimeString().slice(0, 5)}`;

/** A name as the server sends it can carry stray quote marks or spaces around it; show it clean. */
export const cleanName = (n: unknown) => String(n ?? "").replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, "");

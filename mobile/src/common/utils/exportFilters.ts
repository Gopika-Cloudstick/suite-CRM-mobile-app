import { dfmt, titleCase } from "@/common/utils/format";

// The "Filters:" line printed at the top of every list PDF/Excel. The server prints exactly the text it is given, so the phone must
// send the same wording the website sends. One describer per website list (same labels, same order); every export goes through here.

type Part = string | false | null | undefined;
const join = (parts: Part[]) => parts.filter(Boolean).join(", ");
const range = (label: string, from?: string, to?: string): Part => (from || to) && `${label} ${from ? dfmt(from) : "start"} to ${to ? dfmt(to) : "now"}`;
const search = (s?: string): Part => !!s && `Search "${s}"`;
const status = (s?: string): Part => !!s && "Status " + titleCase(s);

export const alterationFilters = (o: { tab?: string; search?: string; tailor?: string; branch?: string; from?: string; to?: string }) =>
	join([o.tab && o.tab !== "all" && "Status " + titleCase(o.tab), search(o.search), !!o.tailor && "Tailor " + o.tailor, !!o.branch && "Branch " + o.branch, range("Due", o.from, o.to)]);

export const bookingFilters = (o: { search?: string; status?: string; payment?: string; dates?: [label: string, from?: string, to?: string][]; bulk?: boolean; overdue?: boolean; pending?: boolean }) =>
	join([search(o.search), !!o.status && o.status !== "all" && "Status " + o.status.replace(/_/g, " "), !!o.payment && "Payment " + o.payment, ...(o.dates ?? []).map(([l, f, t]) => range(l, f, t)), !!o.bulk && "Bulk only", !!o.overdue && "Overdue", !!o.pending && "Pending returns"]);

export const customerFilters = (o: { sale: boolean; search?: string; branch?: string; from?: string; to?: string; pendingOnly?: boolean }) =>
	join([o.sale ? "Sale customers" : "Rental customers", search(o.search), !!o.branch && "Branch " + o.branch, !!o.pendingOnly && "Pending payments", range("Added", o.from, o.to)]);

export const expenseFilters = (o: { search?: string; branch?: string; category?: string; mode?: string; from?: string; to?: string }) =>
	join([range("Date", o.from, o.to), search(o.search), !!o.branch && "Branch " + o.branch, !!o.category && "Category " + o.category, !!o.mode && "Payment " + o.mode]);

export const inventoryFilters = (o: { search?: string; branch?: string; category?: string; status?: string; size?: string; color?: string }) =>
	join([search(o.search), !!o.branch && "Branch " + o.branch, !!o.category && "Category " + o.category, status(o.status === "all" ? "" : o.status), !!o.size && "Size " + o.size, !!o.color && "Colour " + o.color]);

export const saleFilters = (o: { search?: string; branch?: string; category?: string; staff?: string; mode?: string; status?: string; from?: string; to?: string }) =>
	join([search(o.search), !!o.branch && "Branch " + o.branch, !!o.category && "Category " + o.category, !!o.staff && "Staff " + o.staff, !!o.mode && "Payment " + o.mode, status(o.status), range("Date", o.from, o.to)]);

export const saleProductFilters = (o: { search?: string; branch?: string; category?: string; inStock?: boolean }) =>
	join([search(o.search), !!o.branch && "Branch " + o.branch, !!o.category && "Category " + o.category, !!o.inStock && "In stock only"]);

export const transferFilters = (o: { search?: string; type?: string; status?: string; branch?: string; overdueOnly?: boolean; from?: string; to?: string }) =>
	join([search(o.search), !!o.type && "Type " + titleCase(o.type), status(o.status), !!o.branch && "Branch " + o.branch, !!o.overdueOnly && "Overdue only", range("Transfer date", o.from, o.to)]);

import { PERMISSION_MODULES } from "../demo/demo-staff";
import type { SpecialKey } from "../types/staff.types";

/** The permissions of a role beyond viewing and changing a module (the website lists them under their module). */
export const SPECIALS: { key: SpecialKey; module: string; name: string; description: string }[] = [
	{ key: "delete_invoice", module: "Invoice", name: "can delete invoice", description: "Delete an invoice, which takes it off the booking for good." },
	{ key: "backdate_invoice", module: "Invoice", name: "can backdate invoice", description: "Give an invoice a date earlier than today." },
	{ key: "skip_advance", module: "Invoice", name: "can skip advance", description: "Create a booking without collecting the required advance." },
	{ key: "custom_invoice_number", module: "Invoice", name: "can custom invoice number", description: "Type an invoice number instead of taking the next one." },
	{ key: "backdate_return", module: "Rental", name: "can backdate return", description: "Receive a return with a date earlier than today." },
	{ key: "approve_discount", module: "Discount", name: "can approve discount", description: "Approve or reject discount requests made by others." },
	{ key: "authorize_booking_removal", module: "Booking", name: "can authorize booking removal", description: "Authorise taking a garment off a booking." }
];

export interface PermissionRow {
	id: string;
	module: string;
	/** "view" and "change" are the module switches; the rest are the extra permissions above. */
	kind: "view" | "change" | SpecialKey;
	name: string;
	description: string;
	/** Moves money, reopens closed records or changes who may do what: granting it asks first. */
	sensitive: boolean;
}

const lower = (m: string) => m.toLowerCase();
// "can change role and permission" and "can change setting" are the Role and Setting change switches.
const CHANGE_NAME: Record<string, string> = { Role: "can change role and permission", Setting: "can change setting" };
// Modules that only have a view switch in the app (no change permission).
const VIEW_ONLY = ["Customer Location"];
// Accounts and Reports are read-only screens: the server defines only "can view account" / "can view report" for them, so there is nothing a
// "change" switch could save (it failed with "the server has no permission for this switch"). Their change switch is offered only if the
// server ever lists such a permission, which is passed in as `serverHasChange`; otherwise the module shows its view switch alone.
const CHANGE_IF_SERVER_HAS = ["Account", "Report"];
const SENSITIVE_MODULE_CHANGE = ["Role", "Setting"];

/** Every permission a role can have, grouped by module: view, change, then the extra ones of that module. */
export function permissionRows(serverHasChange: (module: string) => boolean = () => false): PermissionRow[] {
	return PERMISSION_MODULES.flatMap((m) => [
		{ id: m + ":view", module: m, kind: "view" as const, name: "can view " + lower(m), description: "See " + lower(m) + " records and screens.", sensitive: false },
		...(VIEW_ONLY.includes(m) || (CHANGE_IF_SERVER_HAS.includes(m) && !serverHasChange(m)) ? [] : [{ id: m + ":change", module: m, kind: "change" as const, name: CHANGE_NAME[m] ?? "can change " + lower(m), description: m === "Role" ? "Change roles and what each role may do." : m === "Setting" ? "Change the business settings: tax, advance, deposit, late fees." : "Add, edit and delete " + lower(m) + " records.", sensitive: SENSITIVE_MODULE_CHANGE.includes(m) }]),
		...SPECIALS.filter((s) => s.module === m).map((s) => ({ id: m + ":" + s.key, module: m, kind: s.key, name: s.name, description: s.description, sensitive: true }))
	]);
}

export const SENSITIVE_ROWS = () => permissionRows().filter((r) => r.sensitive);

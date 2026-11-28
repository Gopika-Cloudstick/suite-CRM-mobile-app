import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { DateField, SelectField, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { useScope } from "@/common/hooks/useLookups";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addStaff } from "../store/staffSlice";
import { saveStaff } from "../store/staffThunks";
import type { Staff, StaffInput, StaffType } from "../types/staff.types";
import { generatePassword, passwordError } from "../utils/password";
import { DEFAULT_ROLE, STAFF_TYPES, staffTypeOf } from "../utils/staffTypes";
import type { Credentials } from "./CredentialsSheet";

interface Props {
	visible: boolean;
	staff?: Staff;
	onClose: () => void;
	onCreated: (c: Credentials) => void;
}

type Errors = Partial<Record<"name" | "email" | "password" | "phone" | "type" | "branch" | "discount" | "joined", string>>;

// Add / edit staff with the website's fields: name, login email, password (generated when left empty), contact number,
// joining date, what the person does (the role: sales, tailor, manager, accountant), the permission role (the default for that
// role unless another is chosen), the branch, the discount limit and whether bulk bookings can be assigned to them automatically.
export function StaffFormSheet({ visible, staff, onClose, onCreated }: Props) {
	const dispatch = useAppDispatch();
	const all = useAppSelector((s) => s.staff.staff);
	const roles = useAppSelector((s) => s.staff.roles);
	const branches = useAppSelector((s) => s.branches.branches);
	const scope = useScope();
	const branchId = scope.branchId;
	const blank = { name: "", email: "", phone: "", role: "", type: "sales" as StaffType, branch: branchId, joined: TODAY, maxDiscount: 0, autoAssign: true };
	const [f, setF] = useState<StaffInput>(blank);
	const [discount, setDiscount] = useState("0");
	const [password, setPassword] = useState("");
	const [errors, setErrors] = useState<Errors>({});

	useOnOpen(visible, () => {
		setF(staff
			? { name: staff.name, email: staff.email, phone: staff.phone, role: staff.role, type: staffTypeOf(staff), branch: staff.branch, joined: staff.joined, maxDiscount: staff.maxDiscount, autoAssign: staff.autoAssign !== false }
			: blank);
		setDiscount(String(staff?.maxDiscount ?? 0));
		setPassword("");
		setErrors({});
	});

	const patch = (p: Partial<StaffInput>, key?: keyof Errors) => {
		setF((x) => ({ ...x, ...p }));
		if (key) setErrors((e) => ({ ...e, [key]: undefined }));
	};

	// The permission roles that can be given: active ones (not the system Super Admin), and the one the person already has.
	const roleOptions = roles.filter((r) => r.name !== "Super Admin" && (r.active || r.name === f.role)).map((r) => [r.name, r.name] as [string, string]);
	const defaultRole = DEFAULT_ROLE[f.type ?? "sales"];
	const isSuper = staff?.role === "Super Admin";

	const save = () => {
		const found: Errors = {};
		const email = f.email.trim().toLowerCase();
		const pct = Number(discount);
		if (!f.name.trim()) found.name = "Name is required";
		if (!staff) {
			if (!email) found.email = "Email is required";
			else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) found.email = "Enter a valid email address";
			else if (all.some((x) => x.email.toLowerCase() === email)) found.email = "A staff member with this email already exists";
			if (password && passwordError(password)) found.password = passwordError(password);
		}
		if (!/^\d{10}$/.test(f.phone)) found.phone = "Contact number must be 10 digits";
		if (!f.joined) found.joined = "Joining date is required";
		// A super admin has no branch; everyone else belongs to one.
		if (!f.branch && !isSuper) found.branch = "Choose a branch";
		if (discount.trim() === "" || Number.isNaN(pct) || pct < 0 || pct > 100) found.discount = "Enter a value between 0 and 100";
		const role = isSuper ? "Super Admin" : f.role || defaultRole;
		if (!isSuper && !roles.some((r) => r.name === role && (r.active || r.name === staff?.role))) found.type = "No matching permission role is set up for this role";
		if (Object.keys(found).length) {
			setErrors(found);
			return toast(found.type && Object.keys(found).length === 1 ? found.type : "Fix the highlighted fields");
		}
		const input = { ...f, role, name: f.name.trim(), maxDiscount: pct };
		if (staff) {
			dispatch(saveStaff({ id: staff.id, ...input, email: staff.email }));
			onClose();
			return toast("Staff updated");
		}
		const next = password || generatePassword();
		const n = all.length + 1;
		dispatch(addStaff({ id: "s" + n, code: "UC-S" + String(n).padStart(3, "0"), active: true, password: next, ...input, email }));
		onClose();
		toast("Staff created");
		if (!password) onCreated({ name: input.name, email, password: next });
	};

	return (
		<Sheet footer={<Button label="Save staff" block onPress={save} />} visible={visible} title={staff ? "Edit staff" : "Add staff"} onClose={onClose}>
			<TextField label="Name" req value={f.name} error={errors.name} autoCapitalize="words" onChange={(v) => patch({ name: v }, "name")} />
			<TextField label="Email (login)" req value={f.email} error={errors.email} keyboard="email-address" disabled={!!staff} hint={staff ? "The login email cannot be changed" : undefined} onChange={(v) => patch({ email: v }, "email")} />
			{staff ? null : <TextField label="Password" secure autoCapitalize="none" value={password} error={errors.password} placeholder="Leave blank to auto-generate" hint="A secure password is generated if left blank; the staff member can change it later" onChange={(v) => { setPassword(v); setErrors((e) => ({ ...e, password: undefined })); }} />}
			<TextField label="Contact number" req keyboard="phone-pad" maxLength={10} placeholder="10-digit mobile number" value={f.phone} error={errors.phone} onChange={(v) => patch({ phone: v.replace(/\D/g, "") }, "phone")} />
			<DateField label="Joining date" req value={f.joined} onChange={(v) => patch({ joined: v }, "joined")} />
			<SelectField label="Role" req value={f.type ?? "sales"} error={errors.type} options={STAFF_TYPES} onChange={(v) => patch({ type: v as StaffType, role: "" }, "type")} />
			{isSuper ? null : <SelectField label="Permission role" value={f.role} placeholder={`Default for this role (${defaultRole})`} options={[["", `Default for this role (${defaultRole})`], ...roleOptions]} hint="Controls what this person can see and do. Create more roles under Roles & permissions." onChange={(v) => patch({ role: v })} />}
			<SelectField label="Branch" req={!isSuper} disabled={scope.isBound} value={f.branch} error={errors.branch} placeholder="Choose a branch" options={[...(isSuper ? [["", "All branches (no branch)"] as [string, string]] : []), ...branches.map((b) => [b.id, b.name] as [string, string])]} onChange={(v) => patch({ branch: v }, "branch")} />
			<TextField label="Max discount without approval (%)" keyboard="number-pad" maxLength={3} value={discount} error={errors.discount} hint="Discounts above this need manager approval" onChange={(v) => { setDiscount(v.replace(/\D/g, "")); setErrors((e) => ({ ...e, discount: undefined })); }} />
			<SwitchRow label="Eligible for automatic assignment of bulk bookings" value={f.autoAssign !== false} onChange={(v) => patch({ autoAssign: v })} />
		</Sheet>
	);
}

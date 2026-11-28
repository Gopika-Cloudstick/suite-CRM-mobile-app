import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addRole, updateRole } from "../store/staffSlice";
import type { Role } from "../types/staff.types";

interface Props {
	visible: boolean;
	/** The role being edited; leave out for a new one. */
	role?: Role | null;
	onClose: () => void;
	/** Called with the new role's id once it is made. */
	onCreated?: (id: string) => void;
}

export function RoleFormSheet({ visible, role, onClose, onCreated }: Props) {
	const dispatch = useAppDispatch();
	const roles = useAppSelector((s) => s.staff.roles);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [error, setError] = useState("");
	useOnOpen(visible, () => { setName(role?.name ?? ""); setDescription(role?.description ?? ""); setError(""); });

	const save = () => {
		const n = name.trim();
		if (!n) return setError("Role name is required");
		if (roles.some((r) => r.id !== role?.id && r.name.toLowerCase() === n.toLowerCase())) return setError("A role with this name already exists");
		if (role) {
			dispatch(updateRole({ id: role.id, name: n, description: description.trim() }));
			toast("Role updated");
		} else {
			const id = "ro" + Date.now();
			dispatch(addRole({ id, name: n, description: description.trim() }));
			onCreated?.(id);
			toast("Role created with every permission switched on. Switch off what it should not have.");
		}
		onClose();
	};

	return (
		<Sheet visible={visible} title={role ? "Edit role" : "New role"} onClose={onClose} footer={<Button label={role ? "Save role" : "Create role"} block onPress={save} />}>
			<TextField label="Role name" req maxLength={60} value={name} onChange={(v) => { setName(v); setError(""); }} error={error} />
			<TextField label="Description" multiline maxLength={255} value={description} onChange={setDescription} />
		</Sheet>
	);
}

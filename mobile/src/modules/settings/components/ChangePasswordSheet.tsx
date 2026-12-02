import { passwordChangeOnServer } from "@/common/api/writes";
import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import type { Staff } from "@/modules/staff/types/staff.types";
import { passwordError } from "@/modules/staff/utils/password";

interface Props {
	visible: boolean;
	me: Staff;
	onClose: () => void;
}

type Errors = Partial<Record<"current" | "next" | "confirm", string>>;

export function ChangePasswordSheet({ visible, me, onClose }: Props) {
	const [current, setCurrent] = useState("");
	const [next, setNext] = useState("");
	const [confirm, setConfirm] = useState("");
	const [errors, setErrors] = useState<Errors>({});
	useOnOpen(visible, () => { setCurrent(""); setNext(""); setConfirm(""); setErrors({}); });

	const save = () => {
		const found: Errors = {};
		if (!current) found.current = "Enter your current password";
		if (!next) found.next = "Enter a new password";
		else if (passwordError(next)) found.next = passwordError(next);
		else if (next === current) found.next = "The new password must be different from the current one";
		if (next && confirm !== next) found.confirm = "The new passwords do not match";
		if (Object.keys(found).length) return setErrors(found);
		void passwordChangeOnServer(current, next).then((ok) => { if (ok) onClose(); });
	};

	return (
		<Sheet footer={
				<>
					<Button label="Change password" block onPress={save} />
				</>
			} visible={visible} title="Change password" onClose={onClose}>
			<TextField label="Current password" secure autoCapitalize="none" value={current} error={errors.current} onChange={(v) => { setCurrent(v); setErrors((e) => ({ ...e, current: undefined })); }} />
			<TextField label="New password" secure autoCapitalize="none" value={next} error={errors.next} hint="At least 8 characters" onChange={(v) => { setNext(v); setErrors((e) => ({ ...e, next: undefined })); }} />
			<TextField label="Confirm new password" secure autoCapitalize="none" value={confirm} error={errors.confirm} onChange={(v) => { setConfirm(v); setErrors((e) => ({ ...e, confirm: undefined })); }} onSubmit={save} />
		</Sheet>
	);
}

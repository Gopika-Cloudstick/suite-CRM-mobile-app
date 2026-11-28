import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { setStaffPassword } from "../store/staffSlice";
import type { Staff } from "../types/staff.types";
import { generatePassword, passwordError } from "../utils/password";
import type { Credentials } from "./CredentialsSheet";

interface Props {
	staff: Staff | null;
	onClose: () => void;
	onGenerated: (c: Credentials) => void;
}

export function ResetPasswordSheet({ staff, onClose, onGenerated }: Props) {
	const dispatch = useAppDispatch();
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	useOnOpen(staff !== null, () => { setPassword(""); setError(""); });

	const save = () => {
		if (!staff) return;
		// A blank password asks for a generated one, as on the web.
		const bad = password ? passwordError(password) : "";
		if (bad) return setError(bad);
		const next = password || generatePassword();
		dispatch(setStaffPassword({ id: staff.id, password: next }));
		onClose();
		if (password) toast("Password updated");
		else onGenerated({ name: staff.name, email: staff.email, password: next });
	};

	return (
		<Sheet footer={
				<>
					<Button label="Save password" block onPress={save} />
				</>
			} visible={staff !== null} title={`Reset password for ${staff?.name ?? ""}`} onClose={onClose}>
			<AppText color="muted">Set a new password, or leave it blank to generate a secure one.</AppText>
			<TextField label="New password" secure autoCapitalize="none" value={password} placeholder="Leave blank to auto-generate" error={error} hint="At least 8 characters, or leave blank to generate a secure one" onChange={(v) => { setPassword(v); setError(""); }} onSubmit={save} />
		</Sheet>
	);
}

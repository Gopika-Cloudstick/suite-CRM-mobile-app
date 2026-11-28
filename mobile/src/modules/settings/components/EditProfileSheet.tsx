import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { toast } from "@/common/utils/toast";
import { saveStaff } from "@/modules/staff/store/staffThunks";
import type { Staff } from "@/modules/staff/types/staff.types";
import { useAppDispatch } from "@/store/hooks";

interface Props {
	visible: boolean;
	me: Staff;
	onClose: () => void;
}

export function EditProfileSheet({ visible, me, onClose }: Props) {
	const dispatch = useAppDispatch();
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
	useOnOpen(visible, () => { setName(me.name); setPhone(me.phone); setErrors({}); });

	const save = () => {
		const found: typeof errors = {};
		if (!name.trim()) found.name = "Name is required";
		if (phone && !/^\d{10}$/.test(phone)) found.phone = "Contact number must be 10 digits";
		if (Object.keys(found).length) return setErrors(found);
		dispatch(saveStaff({ id: me.id, name: name.trim(), phone }));
		onClose();
		toast("Profile updated");
	};

	return (
		<Sheet footer={
				<>
					<Button label="Save details" block onPress={save} />
				</>
			} visible={visible} title="Edit details" onClose={onClose}>
			<TextField label="Email (login)" value={me.email} disabled onChange={() => {}} />
			<TextField label="Name" req value={name} error={errors.name} autoCapitalize="words" onChange={(v) => { setName(v); setErrors((e) => ({ ...e, name: undefined })); }} />
			<TextField label="Contact number" keyboard="phone-pad" maxLength={10} placeholder="10-digit mobile number" value={phone} error={errors.phone} onChange={(v) => { setPhone(v.replace(/\D/g, "")); setErrors((e) => ({ ...e, phone: undefined })); }} onSubmit={save} />
		</Sheet>
	);
}

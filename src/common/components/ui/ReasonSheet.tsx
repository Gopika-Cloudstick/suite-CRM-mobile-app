import { useState } from "react";

import { AppText } from "./AppText";
import { Button } from "./Button";
import { TextField } from "./Fields";
import { Sheet } from "./Sheet";
import { toast } from "@/common/utils/toast";
import { useOnOpen } from "@/common/hooks/useOnOpen";

interface Props {
	visible: boolean;
	title: string;
	text: string;
	label: string;
	onClose: () => void;
	onConfirm: (reason: string) => void;
}

export function ReasonSheet({ visible, title, text, label, onClose, onConfirm }: Props) {
	const [reason, setReason] = useState("");
	useOnOpen(visible, () => { setReason(""); });
	return (
		<Sheet visible={visible} title={title} onClose={onClose}>
			<AppText color="muted">{text}</AppText>
			<TextField label="Reason" req multiline value={reason} onChange={setReason} />
			<Button label={label} variant="danger" block onPress={() => (reason.trim() ? onConfirm(reason.trim()) : toast("Enter a reason"))} />
		</Sheet>
	);
}

interface ConfirmProps {
	visible: boolean;
	title: string;
	text: string;
	label: string;
	danger?: boolean;
	onClose: () => void;
	onConfirm: () => void;
}

export function ConfirmSheet({ visible, title, text, label, danger = true, onClose, onConfirm }: ConfirmProps) {
	return (
		<Sheet visible={visible} title={title} onClose={onClose}>
			<AppText color="muted">{text}</AppText>
			<Button label={label} variant={danger ? "danger" : "solid"} block onPress={onConfirm} />
			<Button label="Keep as is" variant="ghost" block onPress={onClose} />
		</Sheet>
	);
}

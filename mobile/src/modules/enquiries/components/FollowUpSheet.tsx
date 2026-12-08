import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { enquiryStatusOnServer } from "@/common/api/writes";

import type { Enquiry } from "../types/enquiry.types";

interface Props {
	/** The enquiry being followed up; null while the sheet is closed. */
	enquiry: Enquiry | null;
	onClose: () => void;
}

// Marking an enquiry Follow-up (or adding to one that already is) needs a note: what was said and what the customer decided.
export function FollowUpSheet({ enquiry, onClose }: Props) {
	const [note, setNote] = useState("");
	useOnOpen(!!enquiry, () => { setNote(""); });
	const { errors, check } = useFormErrors(() => (note.trim() ? {} : { note: "Write a note about the follow-up" }), !!enquiry);
	const save = () => {
		if (!enquiry) return;
		if (!check()) return;
		enquiryStatusOnServer(enquiry.id, "followed_up", note.trim(), "Follow-up note saved");
		onClose();
	};
	return (
		<Sheet footer={
				<>
					<Button label="Save follow-up" block onPress={save} />
				</>
			} visible={!!enquiry} title={"Follow-up: " + (enquiry?.name ?? "")} onClose={onClose}>
			<TextField label="Follow-up note" req error={errors.note} multiline placeholder="Who you spoke to, what the customer said, when to call again..." value={note} onChange={setNote} />
		</Sheet>
	);
}

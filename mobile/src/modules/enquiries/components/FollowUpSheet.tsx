import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { enquiryStatusOnServer } from "@/common/api/writes";
import { toast } from "@/common/utils/toast";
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
	const save = () => {
		if (!enquiry) return;
		if (!note.trim()) return toast("Write a note about the follow-up");
		enquiryStatusOnServer(enquiry.id, "followed_up", note.trim(), "Follow-up note saved");
		onClose();
	};
	return (
		<Sheet footer={
				<>
					<Button label="Save follow-up" block onPress={save} />
				</>
			} visible={!!enquiry} title={"Follow-up: " + (enquiry?.name ?? "")} onClose={onClose}>
			<TextField label="Follow-up note" req multiline placeholder="Who you spoke to, what the customer said, when to call again..." value={note} onChange={setNote} />
		</Sheet>
	);
}

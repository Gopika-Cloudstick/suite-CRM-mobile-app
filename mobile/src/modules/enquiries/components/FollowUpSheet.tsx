import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { useUser } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { addFollowUp } from "../store/enquirySlice";
import type { Enquiry } from "../types/enquiry.types";

interface Props {
	/** The enquiry being followed up; null while the sheet is closed. */
	enquiry: Enquiry | null;
	onClose: () => void;
}

// Marking an enquiry Follow-up (or adding to one that already is) needs a note: what was said and what the customer decided.
export function FollowUpSheet({ enquiry, onClose }: Props) {
	const dispatch = useAppDispatch();
	const user = useUser();
	const [note, setNote] = useState("");
	useOnOpen(!!enquiry, () => { setNote(""); });
	const save = () => {
		if (!enquiry) return;
		if (!note.trim()) return toast("Write a note about the follow-up");
		dispatch(addFollowUp({ id: enquiry.id, text: note.trim(), date: TODAY, by: user }));
		onClose();
		toast("Follow-up note saved");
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

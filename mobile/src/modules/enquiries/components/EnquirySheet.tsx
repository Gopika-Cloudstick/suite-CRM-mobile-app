import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { ChipRow } from "@/common/components/ui/Chips";
import { TextField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { dfmt, titleCase } from "@/common/utils/format";
import { STATUS } from "@/common/utils/status";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addFollowUp, setEnquiryStatus } from "../store/enquirySlice";
import type { Enquiry, EnquiryStatus } from "../types/enquiry.types";

interface Props {
	id: string;
	onClose: () => void;
	onConvert: (e: Enquiry) => void;
}

export function EnquirySheet({ id, onClose, onConvert }: Props) {
	const dispatch = useAppDispatch();
	const e = useAppSelector((s) => s.enquiries.enquiries.find((x) => x.id === id));
	const [follow, setFollow] = useState(false);
	const [note, setNote] = useState("");

	return (
		<Sheet visible={!!e} title={e?.code ?? ""} onClose={onClose}>
			{e ? (
				<>
					<KvList rows={[["Customer", `${e.name}\n${e.phone}`], ["Type", titleCase(e.type)], ["Subject", e.subject || "-"], ["Category", e.cat], ["Source", titleCase(e.source)], ["Status", <Badge key="s" status={e.status} />], ["Notes", e.notes || "-"]]} />
					{e.followups.length ? (
						<>
							<AppText weight="bold" size="md">Follow-ups</AppText>
							{e.followups.map((f, i) => <AppText key={i} size="sm" color="muted">{dfmt(f[1])} · {f[0]}</AppText>)}
						</>
					) : null}
					{e.status !== "converted" ? (
						<>
							<ChipRow bleed={false} value={e.status} onChange={(s) => dispatch(setEnquiryStatus({ id: e.id, status: s as EnquiryStatus }))} options={(["new", "followed_up", "interested", "lost", "cancelled"] as const).map((s) => [s, STATUS[s]?.[0] ?? titleCase(s)])} />
							{follow ? (
								<>
									<TextField label="What happened?" req multiline value={note} onChange={setNote} />
									<Button label="Save follow-up" block onPress={() => { if (!note.trim()) return toast("Write a note first"); dispatch(addFollowUp({ id: e.id, text: note.trim(), date: TODAY })); setNote(""); setFollow(false); toast("Follow-up saved"); }} />
								</>
							) : <Button label="Add follow-up" variant="ghost" block onPress={() => setFollow(true)} />}
							<Button label="Convert to booking" block onPress={() => onConvert(e)} />
						</>
					) : <AppText size="sm" color="muted">{e.booking ? "Converted to booking " + e.booking : "No booking linked"}</AppText>}
				</>
			) : null}
		</Sheet>
	);
}

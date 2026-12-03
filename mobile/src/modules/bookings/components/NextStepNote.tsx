import { router } from "expo-router";

import { Button } from "@/common/components/ui/Button";
import { Note } from "@/common/components/ui/Feedback";
import type { IconName } from "@/common/components/ui/Icon";
import { useCfg } from "@/common/hooks/useLookups";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { ColorName } from "@/common/theme/tokens";
import { markReady } from "../store/bookingThunks";
import type { Booking } from "../types/booking.types";
import { altEntries, balOf, depositActive, lateOf, stepsOf } from "../utils/bookingMath";

interface Props {
	booking: Booking;
}

export function NextStepNote({ booking: b }: Props) {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const branches = useAppSelector((s) => s.branches.branches);
	const st = stepsOf(b, []);
	const L = lateOf(b, cfg);
	const rental = () => router.push({ pathname: "/rental/[id]", params: { id: b.id } });
	const sm = (label: string, onPress: () => void) => <Button label={label} size="sm" onPress={onPress} />;

	let color: ColorName = "info";
	let title = "";
	let text = "";
	let action: React.ReactNode = null;
	let icon: IconName = "clock";

	if (b.status === "cancelled") {
		color = "statusRetired"; icon = "x"; title = "This booking is cancelled"; text = "Nothing more to do. The timeline shows what happened.";
	} else if (b.status === "returned" && (balOf(b) > 0 || (depositActive(b, branches) && b.deposit!.collected > 0 && b.deposit!.status === "collected"))) {
		const dep = depositActive(b, branches) && b.deposit!.collected > 0 && b.deposit!.status === "collected";
		color = "warning"; icon = "alert";
		title = dep ? "Garments are back, the deposit is not settled" : "Garments are back, payment is pending";
		text = dep ? "Settle the security deposit (refund it or keep it for charges) to complete the booking." : `${money(balOf(b))} is still due on the invoice. Collect it to complete the booking.`;
		action = sm(dep ? "Settle deposit" : "Collect payment", rental);
	} else if (b.status === "returned") {
		color = "success"; icon = "check"; title = "Booking completed"; text = "Garments are back and the deposit is settled.";
	} else if (!b.invoice && b.status !== "delivered") {
		color = "warning"; icon = "alert"; title = "Create the invoice"; text = "This booking has no invoice yet. Create one so the advance and the balance can be collected.";
	} else if (b.status === "delivered") {
		action = sm("Go to return", rental);
		if (L.days) { color = "warning"; icon = "alert"; title = `Return is ${L.days} day(s) overdue`; text = `Late fee of ${money(L.fee)} is added to the invoice. Take the return to settle it.`; }
		else { title = "Waiting for the return"; text = `Expected back on ${dfmt(b.ret)}.`; }
	} else if (b.status === "booked" && st.pend) {
		color = "warning"; icon = "alert"; title = "Complete the alterations"; text = `${st.pend} alteration(s) must be completed before the booking can be marked ready to deliver.`;
		// Open the garment that still has pending work; if the booking has none to find, fall back to the list.
		const first = altEntries(b).find((e) => e.alt.status !== "completed");
		action = sm("View alterations", () => (first ? router.push({ pathname: "/alteration/[id]", params: { id: b.id + ":" + first.it.gid } }) : router.push("/alterations")));
	} else if (b.status === "booked") {
		color = "success"; icon = "check"; title = st.adv ? "Advance received" : "Ready to deliver";
		text = (st.adv ? "Everything is in place. " : "") + "Mark the booking ready to deliver, it then waits in Delivery & return under Pending." + (st.adv ? "" : ` Advance of ${money(st.inv ? st.inv.advance : 0)} is not fully collected yet (optional).`);
		action = sm("Ready to deliver", () => { const m = dispatch(markReady(b.id)); toast(m || `${b.id} is ready to deliver`); });
	} else {
		title = "Ready for pickup"; text = `Hand the garments over on ${dfmt(b.pickup)}. The balance payment and the delivery are completed in Delivery & return, under Pending.`;
		action = sm("Go to delivery", rental);
	}

	return <Note flush color={color} icon={icon} title={title} text={text} action={action ? <>{action}</> : undefined} />;
}

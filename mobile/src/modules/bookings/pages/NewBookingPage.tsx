import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Banner } from "@/common/components/ui/Feedback";
import { useSpecial, useAllBookings, useBranch, useScope, useCfg, useCustomers, useAccessoryStock, useDiscountRights, useGarments } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { yearBlock } from "@/modules/branches/utils/financialYear";
import { AlterationsStep } from "../components/wizard/AlterationsStep";
import { BillingStep } from "../components/wizard/BillingStep";
import { CustomerStep } from "../components/wizard/CustomerStep";
import { DraftSummary } from "../components/wizard/DraftSummary";
import { GarmentsStep } from "../components/wizard/GarmentsStep";
import { createBookingOnServer } from "@/common/api/writes";
import type { BookingDraft } from "../types/booking.types";
import { checkStep, newDraft, nbTotals } from "../utils/draftMath";

const STEPS = ["Garments", "Customer", "Alterations", "Billing"];

export default function NewBookingPage() {
	const { colors } = useTheme();
	const cfg = useCfg();
	const garments = useGarments();
	const accStock = useAccessoryStock();
	const customers = useCustomers();
	const branches = useAppSelector((s) => s.branches.branches);
	const years = useAppSelector((s) => s.branches.years);
	const allStaff = useAppSelector((s) => s.staff.staff);
	const meId = useAppSelector((s) => s.settings.userId);
	const current = useBranch();
	const scope = useScope();
	const params = useLocalSearchParams<{ garment?: string; customer?: string; phone?: string; name?: string; enquiry?: string; notes?: string; event?: string; branch?: string }>();

	const [draft, setDraft] = useState<BookingDraft>(() => {
		const d = newDraft(scope.all && branches.some((b) => b.id === params.branch) ? params.branch! : current.id, { phone: params.phone, name: params.name, enquiry: params.enquiry, notes: params.notes, event: params.event });
		// The signed-in person is the sales person when they are one at this branch, as on the website.
		const me = allStaff.find((x) => x.id === meId);
		if (me && me.active && me.branch === d.branch && (me.role === "Sales" || me.role === "Branch manager")) d.staff = me.name;
		if (params.garment) d.items = [{ gid: params.garment, acc: [], alt: { on: false, loc: "", req: "", desc: "", tailor: "", due: "" } }];
		const c = params.customer ? customers.find((x) => x.id === params.customer) : undefined;
		if (c) d.cust = { id: c.id, phone: c.phone, name: c.name, email: c.email, address: c.address, city: c.city, pincode: c.pincode ?? "", idType: c.idType, idNo: c.idNo };
		return d;
	});
	const [step, setStep] = useState(0);
	const [reached, setReached] = useState(0);
	// Once a step was refused, that step marks every field still wrong, all at once. A mark goes as soon as the field is valid.
	const [tried, setTried] = useState<Record<number, boolean>>({});
	const custTried = !!tried[1];

	const set = <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
	const branch = branches.find((b) => b.id === draft.branch) ?? current;
	const { limit } = useDiscountRights();
	const allBookings = useAllBookings();
	const can = useSpecial();
	const check = (s: number) => checkStep(s, draft, garments, cfg, branch, limit, allBookings, can("skip_advance"), accStock);

	const errors = tried[step] ? check(step) : {};
	// Refuses a step: marks all its fields and shows one short message instead of a line per field.
	const refuse = (s: number, m: Record<string, string>) => {
		setTried((t) => ({ ...t, [s]: true }));
		setStep(s);
		const n = Object.keys(m).length;
		toast(n === 1 ? Object.values(m)[0] : "Please fix the " + n + " highlighted fields");
	};

	const goTo = (i: number) => {
		for (let s = step; s < i; s++) { const m = check(s); if (Object.keys(m).length) return refuse(s, m); }
		setStep(i);
		setReached((r) => Math.max(r, i));
	};

	const next = () => { const m = check(step); if (Object.keys(m).length) return refuse(step, m); goTo(step + 1); };

	const [saving, setSaving] = useState(false);
	const save = async () => {
		if (saving) return;
		for (let s = 0; s < 4; s++) { const m = check(s); if (Object.keys(m).length) return refuse(s, m); }
		const blocked = yearBlock(years);
		if (blocked) return toast(blocked);
		const t = nbTotals(draft, garments, cfg, branch, limit);
		setSaving(true);
		try {
			const id = await createBookingOnServer(draft);
			toast(t.pend ? `Booking ${id} created at full price. The ${t.pend.pct}% discount is waiting for approval.` : `Booking ${id} created`);
			router.replace({ pathname: "/booking/[id]", params: { id } });
		} catch (e) {
			toast(e instanceof Error ? e.message : "The booking could not be saved");
		} finally {
			setSaving(false);
		}
	};

	return (
		<Screen
			title="New booking"
			bar={
				<>
					{step > 0 ? <Button label="Back" variant="ghost" flex={1} onPress={() => setStep(step - 1)} /> : null}
					{step < 3 ? <Button label="Next" flex={1} onPress={next} /> : <Button label="Create booking" flex={1} loading={saving} onPress={save} />}
				</>
			}
		>
			<View style={{ flexDirection: "row", gap: 6, marginBottom: 4 }}>
				{STEPS.map((l, i) => {
					const done = i < step;
					return (
						<Pressable key={l} onPress={() => goTo(i)} accessibilityRole="button" style={{ flex: 1, minHeight: 36, paddingTop: 8, borderTopWidth: 4, borderTopColor: i === step ? colors.primary : done ? colors.success : colors.border }}>
							<AppText size="xs" weight="bold" align="center" color={i === step || done ? "text" : "muted"}>{i + 1}. {l}</AppText>
						</Pressable>
					);
				})}
			</View>
			{draft.enquiry ? <Banner color="info" title={"Converting enquiry " + draft.enquiry} text="The enquiry is marked converted once the booking is created." /> : null}
			{step === 0 ? <GarmentsStep draft={draft} set={set} errors={errors} /> : null}
			{step === 1 ? <><CustomerStep draft={draft} set={set} showErrors={custTried} /><DraftSummary draft={draft} /></> : null}
			{step === 2 ? <AlterationsStep draft={draft} set={set} errors={errors} /> : null}
			{step === 3 ? <BillingStep draft={draft} set={set} errors={errors} /> : null}
		</Screen>
	);
}

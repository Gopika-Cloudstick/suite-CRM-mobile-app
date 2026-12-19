import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { AlertList } from "@/common/components/ui/Feedback";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { Panel, SectionHead, TaskRow } from "@/common/components/ui/Pipeline";
import { PickRow } from "@/common/components/ui/Rows";
import { useBookings, useCan, useCustomers, useInScope } from "@/common/hooks/useLookups";
import type { ColorName } from "@/common/theme/tokens";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dshort } from "@/common/utils/format";
import { openTab } from "@/common/utils/openTab";
import { useAppSelector } from "@/store/hooks";
import { alterationTotal, useServerAlterations } from "@/modules/alterations/hooks/useServerAlterations";

import { MENU } from "@/modules/more/utils/menu";
import { setRentalQueue, setRentalsQuery } from "@/modules/rentals/utils/rentalsUi";
import { useRentalQueues } from "@/modules/rentals/hooks/useRentalQueues";
import { isDueToday, isOverdue as transferOverdue } from "@/modules/transfers/utils/transferUi";
import Greeting from "./Greeting";
import MyPerformanceSection, { Cards, useShowsMyPerformance } from "./MyPerformanceSection";

type Card = { label: string; value: string | number; icon: IconName; color: ColorName; badge?: string; onPress?: () => void };

// The dashboard for every role that may not view Reports, built exactly like the website's home page:
// "My performance" (the person's own sales, bookings, billing, discounts, alterations) when the role has Sales / Booking / Invoice / Discount,
// "Your work" (pending bookings, deliveries, returns, alterations, reminders) when it has Booking / Rental / Alteration,
// otherwise shortcuts to the pages the role can open. Each card appears only for a module the role may view.
export default function RoleDashboard() {
	const { colors } = useTheme();
	const can = useCan();
	const inBranch = useInScope();
	const bookings = useBookings();
	const customers = useCustomers();
	const queues = useRentalQueues();
	const reminders = useAppSelector((s) => s.reminders.reminders);
	const allTransferRows = useAppSelector((s) => s.transfers.transfers);
	const branchList = useAppSelector((s) => s.branches.branches);
	const staff = useAppSelector((s) => s.staff.staff);
	const userId = useAppSelector((s) => s.settings.userId);
	const booking = can("Booking"), rental = can("Rental"), alteration = can("Alteration");
	// A Tailor (alteration-only role) gets no "My performance", as on the website: its New / In progress / Done cards are under "Your work".
	const showMine = useShowsMyPerformance();
	const showWork = booking || rental || alteration;
	const me = staff.find((x) => x.id === userId);

	const nameOf = (id: string) => customers.find((c) => c.id === id)?.name ?? id;
	const openQueue = (tab: "deliver" | "return" | "overdue", search = "") => { setRentalsQuery(search); setRentalQueue(tab); openTab("rentals"); };
	const openBookings = () => openTab("bookings", { status: "booked", k: String(Date.now()) });
	const srvAlts = useServerAlterations({}, alteration);
	const altCount = (s: string) => alterationTotal(srvAlts, s) ?? "...";
	const pendingReminders = reminders.filter((r) => r.status === "pending").length;
	const fresh = bookings.filter((b) => b.status === "booked");

	const idOfBranch = (name: string) => branchList.find((b) => b.name === name)?.id;
	const loansDue = can("Stock transfer") ? allTransferRows.filter((t) => t.kind === "garment" && (transferOverdue(t) || isDueToday(t)) && (inBranch(idOfBranch(t.from)) || inBranch(idOfBranch(t.to)))) : [];

	const workCards: Card[] = [
		...(rental ? [
			{ label: "Overdue returns", value: queues.overdue.length, icon: "alert" as IconName, color: "danger" as ColorName, onPress: () => openQueue("overdue") },
			{ label: "Pending deliveries", value: queues.deliver.length, icon: "check" as IconName, color: "primary" as ColorName, onPress: () => openQueue("deliver") },
			{ label: "Awaiting return", value: queues.return.length + queues.overdue.length, icon: "clock" as IconName, color: "primary" as ColorName, onPress: () => openQueue("return") }
		] : []),
		...(booking ? [{ label: "Pending bookings", value: fresh.length, icon: "calendar" as IconName, color: "primary" as ColorName, onPress: openBookings }] : []),
		...(alteration ? [
			{ label: "New alterations", value: altCount("pending"), icon: "scissors" as IconName, color: "primary" as ColorName, onPress: () => router.push({ pathname: "/alterations", params: { tab: "pending" } }) },
			{ label: "In progress", value: altCount("in_progress"), icon: "scissors" as IconName, color: "primary" as ColorName, onPress: () => router.push({ pathname: "/alterations", params: { tab: "in_progress" } }) },
			// The website's third Tailoring card, from the same server counts as the two above, so all three always match it.
			{ label: "Alterations done", value: altCount("completed"), icon: "check" as IconName, color: "primary" as ColorName, onPress: () => router.push({ pathname: "/alterations", params: { tab: "completed" } }) },
		] : []),
		...(rental ? [{ label: "Pending reminders", value: pendingReminders, icon: "bell" as IconName, color: "primary" as ColorName, onPress: () => router.push("/reminders") }] : [])
	];

	const tasks = rental ? [
		...queues.overdue.map((b) => ({ id: b.id, tab: "overdue" as const, name: nameOf(b.cust), sub: b.id + " · return overdue", value: "Late", color: "danger" as ColorName })),
		...queues.deliver.map((b) => ({ id: b.id, tab: "deliver" as const, name: nameOf(b.cust), sub: b.id + " · hand over", value: dshort(b.pickup), color: "statusReady" as ColorName })),
		...queues.return.map((b) => ({ id: b.id, tab: "return" as const, name: nameOf(b.cust), sub: b.id + " · collect return", value: dshort(b.ret), color: "statusDelivered" as ColorName }))
	] : [];

	// My Performance is already on this dashboard (the section above), so only the single-module pages are offered as links here.
	const links = MENU.flatMap((g) => g.items).filter((m) => typeof m.module === "string" && can(m.module));

	return (
		<Screen title="Dashboard" root>
			<Greeting subtitle={"Your tasks and pending work" + (me?.role ? " - signed in as " + me.role : "")} />
			{loansDue.length ? (
				<View style={{ marginBottom: 12 }}>
					<AlertList title="Garment Transfers to Return" subtitle="tap to view" items={loansDue.map((t) => ({ title: t.name, code: t.code, onPress: () => router.push({ pathname: "/transfers", params: { open: t.id } }), route: `${t.from} → ${t.to}`, late: !isDueToday(t), tag: isDueToday(t) ? "Due today" : "Overdue " + dshort(t.expected) }))} />
				</View>
			) : null}

			{showMine ? <MyPerformanceSection /> : null}

			{showWork ? (
				<>
					<SectionHead title="Your work" />
					<Cards items={workCards} />
					{rental ? (
						<>
							<SectionHead title="Today" />
							{tasks.length ? (
								<Panel style={{ paddingVertical: 4 }}>
									{tasks.slice(0, 5).map((t, i, arr) => <TaskRow key={t.id} title={t.name} sub={t.sub} value={t.value} color={t.color} last={i === arr.length - 1} onPress={() => openQueue(t.tab, t.id)} />)}
								</Panel>
							) : <Panel><AppText color="muted">Nothing needs action right now.</AppText></Panel>}
						</>
					) : null}
				</>
			) : null}

			{!showMine && !showWork ? (
				<Panel>
					<AppText weight="semibold">Your work</AppText>
					<AppText size="sm" color="muted" style={{ marginTop: 4, marginBottom: 8 }}>Your role does not include the business dashboard. Open one of the pages you can use:</AppText>
					{links.length ? links.map((m) => <PickRow key={m.label} title={m.label} leading={<Icon name={m.icon} size={16} color={colors.text} />} onPress={() => router.push(m.href)} />) : <AppText color="muted">No pages are available for your role.</AppText>}
				</Panel>
			) : null}
		</Screen>
	);
}

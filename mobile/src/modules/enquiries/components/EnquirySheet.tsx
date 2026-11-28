import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Avatar } from "@/common/components/ui/Avatar";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { ChipRow } from "@/common/components/ui/Chips";
import { KvList } from "@/common/components/ui/Kv";
import { Row, Flex } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { useAllBookings, useGarments, useScope } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, spacing } from "@/common/theme/tokens";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { availabilityOf } from "../utils/availability";
import { setEnquiryStatus } from "../store/enquirySlice";
import type { Enquiry, EnquiryStatus } from "../types/enquiry.types";

// Statuses that are set by hand. New is where every enquiry starts and Converted is reached only by creating the
// booking; a follow-up asks for a note, so it has its own button.
const SETTABLE: [EnquiryStatus, string][] = [["interested", "Interested"], ["lost", "Lost"], ["cancelled", "Cancelled"]];

interface Props {
	id: string;
	onClose: () => void;
	canChange: boolean;
	canConvert: boolean;
	onConvert: (e: Enquiry) => void;
	onFollowUp: (e: Enquiry) => void;
	onEdit: (e: Enquiry) => void;
	onDelete: (e: Enquiry) => void;
}

export function EnquirySheet({ id, onClose, canChange, canConvert, onConvert, onFollowUp, onEdit, onDelete }: Props) {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const e = useAppSelector((s) => s.enquiries.enquiries.find((x) => x.id === id));
	const garments = useGarments();
	const scope = useScope();
	const branchName = useAppSelector((s) => s.branches.branches.find((b) => b.id === e?.branch)?.name ?? "");

	const bookings = useAllBookings();
	const buffer = useAppSelector((s) => s.settings.bufferDays);
	const available = e ? availabilityOf(e, garments, bookings, buffer) : "-";
	const open = !!e && e.status !== "converted" && canChange;

	return (
		<Sheet visible={!!e} title={e?.code ?? ""} onClose={onClose}>
			{e ? (
				<View style={{ gap: spacing.s4 }}>
					{/* Who it is, and where the enquiry stands */}
					<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s3 }}>
						<Avatar name={e.name} size={48} />
						<View style={{ flex: 1, minWidth: 0 }}>
							<AppText size="lg" weight="bold" numberOfLines={1}>{e.name}</AppText>
							<AppText size="sm" color="muted" mono numberOfLines={1}>{e.phone}</AppText>
						</View>
						<Badge status={e.status} />
					</View>

					{/* The next step first */}
					{open ? (
						<View style={{ gap: spacing.s2 }}>
							{canConvert ? <Button label="Convert to booking" block onPress={() => onConvert(e)} /> : null}
							<Row gap={spacing.s2}>
								<Flex><Button label="Edit" icon="edit" variant="ghost" block onPress={() => onEdit(e)} /></Flex>
								<Flex><Button label={e.status === "followed_up" ? "Add note" : "Follow-up"} variant="ghost" block onPress={() => onFollowUp(e)} /></Flex>
								<Flex><Button label="Delete" variant="danger" block onPress={() => onDelete(e)} /></Flex>
							</Row>
						</View>
					) : null}

					<View style={{ gap: spacing.s2 }}>
						<AppText size="sm" weight="bold" color="muted">DETAILS</AppText>
						<View style={{ backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.s4 }}>
							<KvList rows={[
								["Type", titleCase(e.type)],
								[e.type === "event" ? "Event" : "Garment", (e.subject || "-") + (e.type === "event" && e.event ? " (" + dfmt(e.event) + ")" : "")],
								["Category", e.cat || "-"],
								["Quantity", e.qty ? String(e.qty) : "-"],
								["Required date", e.date ? dfmt(e.date) : "-"],
								...(e.type === "garment" ? [["Available", available] as [string, string]] : []),
								...(scope.all && branchName ? [["Branch", branchName] as [string, string]] : []),
								["Source", titleCase(e.source)],
								["Handled by", e.by || "-"],
								["Received", e.received ? dfmt(e.received) : "-"],
								...(e.status === "converted" && !e.booking ? [["Booking", "No booking linked"] as [string, string]] : []),
							]} />
							{e.status === "converted" && e.booking ? <Pressable accessibilityRole="link" onPress={() => { onClose(); router.push({ pathname: "/booking/[id]", params: { id: e.booking! } }); }} style={{ minHeight: 44, justifyContent: "center" }}><AppText weight="semibold" color="link">Open booking {e.booking}</AppText></Pressable> : null}
						</View>
					</View>

					<View style={{ gap: spacing.s2 }}>
						<AppText size="sm" weight="bold" color="muted">REASON</AppText>
						<View style={{ backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.s4 }}>
							<AppText color={e.notes.trim() ? "text" : "muted"}>{e.notes.trim() || "No reason recorded."}</AppText>
						</View>
					</View>

					{e.followups.length ? (
						<View style={{ gap: spacing.s2 }}>
							<AppText size="sm" weight="bold" color="muted">FOLLOW-UPS</AppText>
							<View style={{ backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.s4 }}>
								{e.followups.map((f, i) => (
									<View key={i} style={{ paddingVertical: spacing.s3, gap: 2, borderBottomWidth: i === e.followups.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
										<AppText size="xs" color="muted">{dfmt(f[1])}{f[2] ? " · " + f[2] : ""}</AppText>
										<AppText>{f[0]}</AppText>
									</View>
								))}
							</View>
						</View>
					) : null}

					{open ? (
						<View style={{ gap: spacing.s1 }}>
							<AppText size="sm" weight="bold" color="muted">MARK AS</AppText>
							<ChipRow wrap value="" onChange={(s) => { dispatch(setEnquiryStatus({ id: e.id, status: s as EnquiryStatus })); toast("Enquiry marked " + titleCase(s).toLowerCase()); }} options={SETTABLE.filter(([s]) => s !== e.status)} />
						</View>
					) : (
						<AppText size="sm" color="muted">{e.booking ? "Converted to booking " + e.booking + ". A converted enquiry is closed." : "Converted. A converted enquiry is closed."}</AppText>
					)}
				</View>
			) : null}
		</Sheet>
	);
}

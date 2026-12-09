import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, Switch, TextInput, View, type KeyboardTypeOptions } from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";

import { AppText } from "./AppText";
import { Icon } from "./Icon";
import { CalendarSheet } from "./CalendarSheet";
import { Sheet } from "./Sheet";
import { revealFocusedInput, revealFocusedInputWithList } from "@/common/hooks/useKeyboardReveal";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { dfmt, tfmt } from "@/common/utils/format";

interface FieldShellProps {
	label: string;
	req?: boolean;
	hint?: string;
	error?: string;
	children: ReactNode;
}

export function FieldShell({ label, req, hint, error, children }: FieldShellProps) {
	return (
		<View style={{ gap: 6 }}>
			<AppText size="sm" weight="semibold" color="muted">
				{label}
				{req ? <AppText size="sm" color="danger"> *</AppText> : null}
			</AppText>
			{children}
			{error ? <AppText size="xs" color="danger" accessibilityRole="alert">{error}</AppText> : hint ? <AppText size="xs" color="muted">{hint}</AppText> : null}
		</View>
	);
}

function useInputStyle(disabled?: boolean) {
	const { colors } = useTheme();
	return {
		minHeight: sizes.control,
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.surface,
		borderRadius: radius.md,
		paddingHorizontal: spacing.s3,
		color: colors.text,
		fontSize: 14,
		opacity: disabled ? 0.55 : 1
	};
}

interface TextFieldProps {
	label: string;
	value: string;
	onChange: (v: string) => void;
	req?: boolean;
	hint?: string;
	error?: string;
	placeholder?: string;
	keyboard?: KeyboardTypeOptions;
	maxLength?: number;
	disabled?: boolean;
	multiline?: boolean;
	secure?: boolean;
	autoCapitalize?: "none" | "characters" | "words" | "sentences";
	returnKeyType?: "done" | "next" | "search";
	onSubmit?: () => void;
}

export function TextField({ label, value, onChange, req, hint, error, placeholder, keyboard, maxLength, disabled, multiline, secure, autoCapitalize, returnKeyType, onSubmit }: TextFieldProps) {
	const { colors } = useTheme();
	const style = useInputStyle(disabled);
	const [reveal, setReveal] = useState(false);
	const input = (
			<TextInput
				value={value}
				onChangeText={onChange}
				editable={!disabled}
				placeholder={placeholder}
				placeholderTextColor={colors.muted}
				keyboardType={keyboard}
				maxLength={maxLength}
				multiline={multiline}
				secureTextEntry={secure && !reveal}
				autoCapitalize={autoCapitalize ?? (keyboard === "email-address" ? "none" : "sentences")}
				autoCorrect={false}
				returnKeyType={returnKeyType ?? (multiline ? "default" : "done")}
				onSubmitEditing={onSubmit}
					onFocus={revealFocusedInput}
				accessibilityLabel={label}
				style={[style, error ? { borderColor: colors.danger } : null, multiline && { minHeight: 80, paddingTop: 10, textAlignVertical: "top" }, secure && { paddingRight: 48 }]}
			/>
	);
	return (
		<FieldShell label={label} req={req} hint={hint} error={error}>
			{secure ? (
				<View>
					{input}
					<Pressable onPress={() => setReveal((v) => !v)} hitSlop={8} disabled={disabled} accessibilityRole="button" accessibilityLabel={reveal ? "Hide password" : "Show password"} style={styles.eye}>
						<Icon name={reveal ? "eyeOff" : "eye"} size={20} color={colors.muted} />
					</Pressable>
				</View>
			) : input}
		</FieldShell>
	);
}

interface SelectFieldProps {
	label: string;
	value: string;
	onChange: (v: string) => void;
	options: [string, string][];
	placeholder?: string;
	req?: boolean;
	disabled?: boolean;
	hint?: string;
	error?: string;
	/** The field itself becomes type-to-search, with the matching options listed under it; use it for long lists such as bookings or customers. */
	searchable?: boolean;
}

export function SelectField(props: SelectFieldProps) {
	return props.searchable ? <ComboField {...props} /> : <PlainSelect {...props} />;
}

function PlainSelect({ label, value, onChange, options, placeholder, req, disabled, hint, error }: SelectFieldProps) {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const style = useInputStyle(disabled);
	const shown = options.filter(([v]) => placeholder === undefined || v !== "");
	const close = () => setOpen(false);
	const current = options.find(([v]) => String(v) === String(value));
	return (
		<FieldShell label={label} req={req} hint={hint} error={error}>
			<Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => setOpen(true)} style={[style, error ? { borderColor: colors.danger } : null, styles.row]}>
				<AppText color={current ? "text" : "muted"} numberOfLines={1} style={{ flex: 1 }}>{current ? current[1] : placeholder ?? "Select"}</AppText>
				<Icon name="down" size={16} color={colors.muted} />
			</Pressable>
			<Sheet visible={open} title={label} onClose={close}>
				{placeholder !== undefined ? <Option label={placeholder} on={value === ""} onPress={() => { onChange(""); close(); }} /> : null}
				{shown.map(([v, l]) => (
					<Option key={v} label={l} on={String(v) === String(value)} onPress={() => { onChange(v); close(); }} />
				))}
			</Sheet>
		</FieldShell>
	);
}

const COMBO_PAGE = 200; // rows rendered at once; "Show more" reveals the next page, so every option stays reachable
const COMBO_REVEAL = 190; // about three rows of the list stay in view above the keyboard

// The dropdown field itself is the search box: tap it and type, and the list under it narrows to what matches.
// No separate search field and no second sheet. The chosen option's label shows in the field once it is picked.
function ComboField({ label, value, onChange, options, placeholder, req, disabled, hint, error }: SelectFieldProps) {
	const { colors } = useTheme();
	const style = useInputStyle(disabled);
	const [text, setText] = useState<string | null>(null); // null = not editing, the field shows the chosen label
	const [open, setOpen] = useState(false);
	const [limit, setLimit] = useState(COMBO_PAGE);
	const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => () => { if (blurTimer.current) clearTimeout(blurTimer.current); }, []);
	const current = options.find(([v]) => String(v) === String(value));
	const words = (text ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
	const matches = options.filter(([v, l]) => v !== "" && words.every((w) => l.toLowerCase().includes(w)));
	const shown = matches.slice(0, limit);
	const pick = (v: string) => { onChange(v); setText(null); setOpen(false); Keyboard.dismiss(); };
	return (
		<FieldShell label={label} req={req} hint={hint} error={error}>
			<View>
				<TextInput
					value={text ?? current?.[1] ?? ""}
					onChangeText={(t) => { setText(t); setLimit(COMBO_PAGE); setOpen(true); }}
					onFocus={() => { if (blurTimer.current) clearTimeout(blurTimer.current); setText(""); setLimit(COMBO_PAGE); setOpen(true); revealFocusedInputWithList(COMBO_REVEAL); }}
					onBlur={() => { blurTimer.current = setTimeout(() => { setOpen(false); setText(null); }, 200); }}
					editable={!disabled}
					placeholder={current ? current[1] : placeholder ?? "Type to search"}
					placeholderTextColor={current ? colors.text : colors.muted}
					autoCorrect={false}
					autoCapitalize="none"
					returnKeyType="search"
					accessibilityLabel={label}
					style={[style, { paddingRight: 48 }, error ? { borderColor: colors.danger } : null]}
				/>
				<View pointerEvents="none" style={styles.eye}>
					<Icon name="down" size={16} color={colors.muted} />
				</View>
			</View>
			{open && !disabled ? (
				<View style={{ gap: 6 }}>
					{placeholder !== undefined && !words.length ? <Option label={placeholder} on={value === ""} onPress={() => pick("")} /> : null}
					{shown.map(([v, l]) => <Option key={v} label={l} on={String(v) === String(value)} onPress={() => pick(v)} />)}
					{matches.length > shown.length ? (
							<Pressable onPress={() => { if (blurTimer.current) clearTimeout(blurTimer.current); setLimit((n) => n + COMBO_PAGE); }} accessibilityRole="button" style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
								<AppText size="xs" color="muted">{`Show more (${matches.length - shown.length} remaining)`}</AppText>
							</Pressable>
						) : null}
					{words.length && !matches.length ? <AppText color="muted" style={{ textAlign: "center", paddingVertical: spacing.s3 }}>{`Nothing matches "${(text ?? "").trim()}"`}</AppText> : null}
				</View>
			) : null}
		</FieldShell>
	);
}

function Option({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
	const { colors } = useTheme();
	return (
		<Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.s3, paddingHorizontal: spacing.s3, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : "transparent", borderRadius: radius.md }}>
			<AppText weight={on ? "bold" : "regular"} style={{ flex: 1 }}>{label}</AppText>
			{on ? <Icon name="check" size={16} color={colors.primary} /> : null}
		</Pressable>
	);
}

interface DateFieldProps {
	label: string;
	value: string;
	onChange: (v: string) => void;
	mode?: "date" | "time";
	req?: boolean;
	min?: string;
	max?: string;
	hint?: string;
	disabled?: boolean;
	error?: string;
}

const toDate = (v: string, mode: "date" | "time") => {
	if (mode === "time") {
		const d = new Date();
		const [h, m] = (v || "09:00").split(":");
		d.setHours(+h, +m, 0, 0);
		return d;
	}
	return v ? new Date(v + "T00:00:00") : new Date();
};

const pad = (n: number) => String(n).padStart(2, "0");

export function DateField({ label, value, onChange, mode = "date", req, min, max, hint, disabled, error }: DateFieldProps) {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const style = useInputStyle(disabled);
	const onPick = (e: DateTimePickerEvent, d?: Date) => {
		if (Platform.OS === "android") setOpen(false);
		if (e.type === "dismissed" || !d) return;
		onChange(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
	};
	const text = value ? (mode === "time" ? tfmt(value) : dfmt(value)) : mode === "time" ? "Select time" : "Select date";
	return (
		<FieldShell label={label} req={req} hint={hint} error={error}>
			<Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => setOpen((o) => !o)} style={[style, error ? { borderColor: colors.danger } : null, styles.row]}>
				<AppText color={value ? "text" : "muted"}>{text}</AppText>
				<Icon name={mode === "time" ? "clock" : "calendar"} size={16} color={colors.muted} />
			</Pressable>
			{mode === "time" ? (
				open ? <DateTimePicker value={toDate(value, "time")} mode="time" display={Platform.OS === "ios" ? "spinner" : "default"} onChange={onPick} /> : null
			) : (
				<CalendarSheet visible={open} title={label} value={value} min={min} max={max} req={req} onPick={onChange} onClose={() => setOpen(false)} />
			)}
		</FieldShell>
	);
}

interface SwitchRowProps {
	label: string;
	value: boolean;
	onChange: (v: boolean) => void;
}

export function SwitchRow({ label, value, onChange }: SwitchRowProps) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: sizes.control }}>
			<AppText weight="semibold" style={{ flex: 1 }}>{label}</AppText>
			{/* The Android switch has built-in side padding; pull it back so the track ends flush with the field edges above and below. */}
			<Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ false: colors.border, true: colors.primary }} thumbColor={colors.white} style={Platform.OS === "android" ? { marginRight: -6 } : undefined} />
		</View>
	);
}

// Switches that belong together, in one bordered block with hairlines between them, so a run of toggles under
// the fields of a sheet reads as one group instead of loose rows floating at uneven distances.
export function SwitchGroup({ children }: { children: ReactNode }) {
	const { colors } = useTheme();
	const rows = Children.toArray(children);
	return (
		<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.s3, overflow: "hidden" }}>
			{rows.map((row, i) => (
				<View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>{row}</View>
			))}
		</View>
	);
}

const styles = StyleSheet.create({
	eye: { position: "absolute", right: 0, top: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" },
	row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }
});

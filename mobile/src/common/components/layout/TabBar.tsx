import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, usePathname } from "expo-router";
import type { MaterialTopTabBarProps } from "expo-router/js-top-tabs";

import { AppText } from "@/common/components/ui/AppText";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { useBookings, useGarments } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { CameraScanner } from "@/modules/bookings/components/wizard/CameraScanner";
import { findBookingByCode } from "@/modules/bookings/utils/findBookingByCode";
import { showTabBar, tabBarHidden } from "@/common/hooks/useTabBarScroll";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { openTab } from "@/common/utils/openTab";
import { FOOTER_OF_PAGE, TAB_NAMES, isProgrammaticMove, registerPager, reportPosition, reportSettled, useActiveTabBy } from "@/common/utils/tabState";

// The four swipeable pages. "More" is its own screen outside the pager, opened from the header menu.
const TAB_ITEMS: { tab: "index" | "bookings" | "rentals" | "customers"; label: string; icon: IconName }[] = [
	{ tab: "index", label: "Home", icon: "home" },
	{ tab: "bookings", label: "Bookings", icon: "calendar" },
	{ tab: "rentals", label: "Rentals", icon: "swap" },
	{ tab: "customers", label: "Customers", icon: "users" }
];

// The one footer, mounted once in the (main) layout so it never re-mounts or swaps while switching.
export function TabBar() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const pathname = usePathname();
	const footer = useActiveTabBy((p) => FOOTER_OF_PAGE[p]);
	const active = pathname === "/more" ? FOOTER_OF_PAGE[TAB_NAMES.length - 1] : footer;

	// No LayoutAnimation here: it also tweens each icon's frame, which made icons visibly grow / shrink on switch.

	// Arriving on a section always brings the footer back, even if the last page scrolled it away.
	useEffect(() => { showTabBar(); }, [pathname]);

	const garments = useGarments();
	const bookings = useBookings();
	const [scanning, setScanning] = useState(false);
	const handled = useRef(false);

	const onScanned = (code: string) => {
		if (handled.current) return; // the camera reports the same code many times a second
		handled.current = true;
		setScanning(false);
		const c = code.trim().toUpperCase();
		// A product label opens that product's own page; only a booking number opens a booking.
		const garment = garments.find((g) => g.bc.toUpperCase() === c);
		if (garment) return router.push({ pathname: "/garment/[id]", params: { id: garment.id } });
		const hit = findBookingByCode(code, garments, bookings);
		if (!hit) return toast("No product or booking found for barcode " + code.trim());
		router.push({ pathname: "/booking/[id]", params: { id: hit.id } });
	};

	const away = 72 + Math.max(insets.bottom, 8) + 40;
	const hideY = tabBarHidden.interpolate({ inputRange: [0, 1], outputRange: [0, away] });

	return (
		<Animated.View pointerEvents="box-none" style={{ transform: [{ translateY: hideY }], position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 8) + 6, zIndex: 30 }}>
			<View style={[{ height: 72, paddingHorizontal: 6, borderRadius: 30, flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, shadow("tab")]}>
				{TAB_ITEMS.map((item, i) => {
					const on = active === i;
					return (
						<Pressable
							key={item.tab}
							accessibilityRole="tab"
							accessibilityLabel={item.label}
							accessibilityState={{ selected: on }}
							onPress={() => {
								showTabBar();
								// Already somewhere inside Home (Overview or Your work): stay on that page.
								if (i === active && pathname !== "/more") return;
								openTab(item.tab, undefined, pathname === "/more");
							}}
							style={{ flex: 1, height: 64, alignItems: "center", justifyContent: "center", gap: 3 }}
						>
							{on ? (
								<View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, ...shadow("md") }}>
									<Icon name={item.icon} size={20} color={colors.onPrimary} />
								</View>
							) : (
								<View style={{ width: 44, height: 28, alignItems: "center", justifyContent: "center" }}>
									<Icon name={item.icon} size={21} color={colors.muted} />
								</View>
							)}
							<AppText size="xs" weight={on ? "bold" : "medium"} numberOfLines={1} style={{ color: on ? colors.primary : colors.muted }}>{item.label}</AppText>
						</Pressable>
					);
				})}
				<View style={{ width: 1, height: 36, backgroundColor: colors.border }} />
				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Scan barcode"
					onPress={() => { showTabBar(); handled.current = false; setScanning(true); }}
					style={{ flex: 1, height: 64, alignItems: "center", justifyContent: "center", gap: 3 }}
				>
					<View style={{ width: 44, height: 28, alignItems: "center", justifyContent: "center" }}>
						<Icon name="scan" size={21} color={colors.muted} />
					</View>
					<AppText size="xs" weight="medium" numberOfLines={1} color="muted">Scan</AppText>
				</Pressable>
			</View>
			<CameraScanner visible={scanning} onClose={() => setScanning(false)} onScanned={onScanned} />
		</Animated.View>
	);
}

// Renders nothing; it only feeds the live pager position to the footer and the header, so both
// switch the moment a page is more than half way across instead of after the swipe settles.
export function PagerBridge({ state, position, navigateToTab }: MaterialTopTabBarProps) {
	const last = useRef(state.index);

	// Page names and the footer switch pages through this, so a tap drives the pager itself instead of a URL lookup.
	// A page with route params (the Bookings status filter) still goes by route, so it receives them.
	useEffect(() => {
		registerPager((index, params) => {
			// Find the page by name, never by position, so the order of the list can not send a tap to the wrong page.
			const route = state.routes.find((r) => r.name === TAB_NAMES[index]);
			if (params || !route) return false;
			navigateToTab(route.key);
			return true;
		});
		return () => registerPager(null);
	}, [navigateToTab, state.routes]);

	// A hard swipe must never skip pages: from Delivery & Return one swipe goes to the next queue (Pending, Delivered,
	// Overdue, Returned) and only after the last one on to Customers. If the pager lands more than one page away
	// without a tap having asked for it, bring it back to the page right next to where it started.
	const settled = useRef(state.index);
	useEffect(() => {
		const from = settled.current;
		const jump = state.index - from;
		if (Math.abs(jump) > 1 && !isProgrammaticMove()) {
			const next = state.routes[from + Math.sign(jump)];
			if (next) {
				settled.current = from + Math.sign(jump);
				navigateToTab(next.key);
				return;
			}
		}
		settled.current = state.index;
		reportSettled(state.index);
	}, [state.index, state.routes, navigateToTab]);

	useEffect(() => {
		const id = position.addListener(({ value }) => {
			const next = Math.max(0, Math.min(state.routes.length - 1, Math.round(value)));
			if (next === last.current) return;
			last.current = next;
			reportPosition(next);
		});
		return () => position.removeListener(id);
	}, [position, state.routes]);

	// Using `position` in a native-driven style keeps it native, so the listener gets frame updates.
	const anchor = position.interpolate({ inputRange: [0, 1], outputRange: [0, 0] });
	return <Animated.View pointerEvents="none" style={{ position: "absolute", width: 0, height: 0, opacity: anchor }} />;
}

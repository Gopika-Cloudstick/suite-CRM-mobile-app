import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useNavigation, usePathname, type Href } from "expo-router";
import type { MaterialTopTabBarProps } from "expo-router/js-top-tabs";

import { GradientFill } from "@/common/components/ui/Gradient";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { soft } from "@/common/theme/tones";
import { useBookings, useGarments } from "@/common/hooks/useLookups";
import { CameraScanner } from "@/modules/bookings/components/wizard/CameraScanner";
import { findBookingByCode } from "@/modules/bookings/utils/findBookingByCode";
import { showTabBar, tabBarHidden } from "@/common/hooks/useTabBarScroll";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { openTab } from "@/common/utils/openTab";
import { FOOTER_OF_PAGE, TAB_NAMES, holdTabs, isProgrammaticMove, jumpToPage, pressTab, registerPager, reportPosition, reportSettled, setLanded, useActiveTabBy } from "@/common/utils/tabState";

// The four swipeable pages. "More" is its own screen outside the pager, opened from the header menu.
// The footer is a floating pill: two pages, the round scan button in the middle, then two more pages.
const TAB_ITEMS: { tab: "index" | "bookings" | "rentals" | "customers"; label: string; icon: IconName }[] = [
	{ tab: "index", label: "Home", icon: "home" },
	{ tab: "bookings", label: "Bookings", icon: "calendar" },
	{ tab: "rentals", label: "Rentals", icon: "swap" },
	{ tab: "customers", label: "Customers", icon: "users" }
];

const BAR_HEIGHT = 68;
const SCAN_SIZE = 66;

// The one footer, mounted once in the (main) layout so it never re-mounts or swaps while switching.
export function TabBar() {
	const { colors, gradients, dark } = useTheme();
	const insets = useSafeAreaInsets();
	const pathname = usePathname();
	const footer = useActiveTabBy((p) => FOOTER_OF_PAGE[p]);
	const active = pathname === "/more" ? FOOTER_OF_PAGE[TAB_NAMES.length - 1] : footer;

	// Arriving on a section always brings the footer back, even if the last page scrolled it away.
	useEffect(() => { showTabBar(); }, [pathname]);
	// The pager is frozen while More is open and for its closing slide, then shows the page it really is on.
	useEffect(() => {
		if (pathname === "/more") { holdTabs(true); return; }
		const t = setTimeout(() => holdTabs(false), 450);
		return () => clearTimeout(t);
	}, [pathname]);

	const garments = useGarments();
	const bookings = useBookings();
	const [scanning, setScanning] = useState(false);
	const [scanMessage, setScanMessage] = useState("");
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

	// Close the camera first and only then open the page: pushing a screen while the camera modal is still
	// sliding away is dropped on some devices, which looked like the scan doing nothing.
	const goTo = (href: Href) => {
		setScanning(false);
		setScanMessage("");
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => router.push(href), 400);
	};

	const onScanned = (raw: string) => {
		const c = raw.trim().replace(/\s+/g, " ").toUpperCase();
		const compact = c.replace(/\s/g, "");
		// A product label opens that product's own page; a booking number opens the booking.
		const garment = garments.find((g) => g.bc.toUpperCase() === c || g.bc.toUpperCase() === compact) ?? garments.find((g) => c.includes(g.bc.toUpperCase()));
		if (garment) return goTo({ pathname: "/garment/[id]", params: { id: garment.id } });
		const hit = findBookingByCode(c, garments, bookings) ?? bookings.find((b) => c.includes(b.id.toUpperCase()));
		if (!hit) return setScanMessage("No product or booking found for " + raw.trim());
		goTo({ pathname: "/booking/[id]", params: { id: hit.id } });
	};

	const away = BAR_HEIGHT + SCAN_SIZE / 3 + Math.max(insets.bottom, 8) + 40;
	const hideY = tabBarHidden.interpolate({ inputRange: [0, 1], outputRange: [0, away] });

	const tab = (i: number) => {
		const item = TAB_ITEMS[i];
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
				style={{ flex: 1, height: BAR_HEIGHT, alignItems: "center", justifyContent: "center" }}
			>
				<View collapsable={false} style={{ width: 58, height: 46, alignItems: "center", justifyContent: "center" }}>
					{/* The curved highlight is always drawn and only fades in/out, so its rounded corners are never lost on Android. */}
					<View collapsable={false} pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 23, overflow: "hidden", backgroundColor: colors.accentSoft, opacity: on ? 1 : 0 }}><GradientFill colors={soft(colors.accentSoft, dark)} radius={23} /></View>
					<Icon name={item.icon} size={on ? 24 : 22} color={on ? colors.primary : colors.muted} />
				</View>
			</Pressable>
		);
	};

	return (
		<Animated.View pointerEvents="box-none" style={{ transform: [{ translateY: hideY }], position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingBottom: Math.max(insets.bottom, 8) + 6, zIndex: 30 }}>
			<View style={[{ height: BAR_HEIGHT, paddingHorizontal: 6, borderRadius: BAR_HEIGHT / 2, flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, shadow("tab")]}>
				{tab(0)}
				{tab(1)}
				<View style={{ width: SCAN_SIZE + 14 }} />
				{tab(2)}
				{tab(3)}
			</View>
			{/* The scan button rises out of the middle of the bar. */}
			<Pressable
				accessibilityRole="button"
				accessibilityLabel="Scan barcode"
				onPress={() => { showTabBar(); setScanMessage(""); setScanning(true); }}
				style={({ pressed }) => [{ position: "absolute", alignSelf: "center", bottom: Math.max(insets.bottom, 8) + 6 + BAR_HEIGHT - SCAN_SIZE / 2 - 2, width: SCAN_SIZE, height: SCAN_SIZE, borderRadius: SCAN_SIZE / 2, backgroundColor: colors.primary, borderWidth: 4, borderColor: colors.bg, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.9 : 1 }, shadow("md")]}
			>
				<GradientFill colors={gradients.primary} radius={SCAN_SIZE / 2 - 4} />
				<Icon name="scan" size={26} color={colors.onPrimary} />
			</Pressable>
			<CameraScanner visible={scanning} message={scanMessage} onClose={() => { setScanning(false); setScanMessage(""); }} onScanned={onScanned} />
		</Animated.View>
	);
}

// Renders nothing; it only feeds the live pager position to the footer and the header, so both
// switch the moment a page is more than half way across instead of after the swipe settles.
export function PagerBridge({ state, position, navigateToTab }: MaterialTopTabBarProps) {
	const last = useRef(state.index);
	const screen = useNavigation();
	// The back handler below is registered once, so it reads the pager's newest state and navigator through these.
	const live = useRef({ state, navigateToTab });
	useEffect(() => { live.current = { state, navigateToTab }; });
	// The pages visited, newest last. Back walks this list itself, so it never depends on the navigator's own history.
	const trail = useRef<number[]>([state.index]);

	// Back (the system back button or gesture) returns to the page you came from, which can be several pages away
	// (Customers back to Home). That move must be treated like a tap: the header and footer name the page it lands on,
	// the "no skipping pages" guard below leaves it alone, and a far jump slides straight there. Without this the guard turned the jump into a one-page step, so the header and the page
	// on screen ended up on different pages.
	useEffect(() => {
		let sub: { remove: () => void } | undefined;
		// React Native calls the newest back handler first, and the router registers its own after its children mount. Registering one tick later puts this one ahead of it.
		const timer = setTimeout(() => { sub = BackHandler.addEventListener("hardwareBackPress", () => {
			if (!screen.isFocused()) return false; // More or a detail page is open over the pager: it handles back itself.
			const { state: tabs, navigateToTab: go } = live.current;
			const pages = trail.current;
			if (pages.length < 2) return false; // On the first page: leave the app as usual.
			const target = pages[pages.length - 2];
			const route = tabs.routes.find((r) => r.name === TAB_NAMES[target]);
			if (!route) return false;
			pages.pop();
			// Header, footer and pager are moved together, exactly the way a footer tap does it.
			pressTab(target);
			// Near moves slide; far ones cut straight there (jumpToPage), the same as a footer tap, so no page on the way is shown.
			if (!jumpToPage(target)) go(route.key);
			return true;
		}); }, 0);
		return () => { clearTimeout(timer); sub?.remove(); };
	}, [screen]);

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
		if (trail.current[trail.current.length - 1] !== state.index) trail.current = [...trail.current.filter((p) => p !== state.index), state.index].slice(-12);
		reportSettled(state.index);
	}, [state.index, state.routes, navigateToTab]);

	useEffect(() => { setLanded(state.index); }, []); // eslint-disable-line react-hooks/exhaustive-deps
	useEffect(() => {
		const id = position.addListener(({ value }) => {
			const whole = Math.round(value);
			setLanded(Math.abs(value - whole) < 0.02 ? Math.max(0, Math.min(state.routes.length - 1, whole)) : -1);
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

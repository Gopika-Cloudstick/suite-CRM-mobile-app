import { router } from "expo-router";

import { TAB_NAMES, jumpToPage, pressTab } from "./tabState";

type TabName = Exclude<(typeof TAB_NAMES)[number], "more">;

const PATH = { index: "/", bookings: "/bookings", rentals: "/rentals", returns: "/returns", overdue: "/overdue", returned: "/returned", customers: "/customers", salecustomers: "/salecustomers" } as const;

// Open one page of the main pager. The page name highlights at once (pressTab), then the pager is driven directly,
// so a tap always lands on that page; only when the pager is not mounted (e.g. from another screen) does it go by route.
export function openTab(name: TabName, params?: Record<string, string>, byRoute = false) {
	const index = TAB_NAMES.indexOf(name);
	pressTab(index);
	// A far move cuts straight to the page and a near one slides (see jumpToPage), so the pages in between are never shown.
	// byRoute: another screen (More) is open over the pager, so the route change is what closes it.
	if (!byRoute && jumpToPage(index, params)) return;
	router.navigate(params ? { pathname: PATH[name], params } : PATH[name]);
}

import { memo, type ComponentType } from "react";

// A page of the main pager is rebuilt by the navigator every time the pager's page changes (new route / navigation props), even though the
// page itself reads nothing from them. On the big pages (Dashboard, Bookings, Customers) that rebuild landed in the middle of the slide and made the swipe
// lag, flicker and leave two pages drawn over each other. The pages take no props, so ignoring the navigator's props is safe: a page
// still redraws whenever its own data (store, hooks, state, context) changes, just no longer because the pager moved.
export function stablePage<P extends object>(Page: ComponentType<P>): ComponentType<P> {
	return memo(Page, () => true) as unknown as ComponentType<P>;
}

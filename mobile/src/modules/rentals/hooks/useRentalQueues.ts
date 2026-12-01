import { useMemo } from "react";

import { useBookings, useCfg } from "@/common/hooks/useLookups";
import { isOverdue } from "@/modules/bookings/utils/bookingMath";

export function useRentalQueues() {
	const cfg = useCfg();
	const bookings = useBookings();
	return useMemo(() => ({
		deliver: bookings.filter((b) => b.status === "ready_to_deliver"),
		return: bookings.filter((b) => b.status === "delivered" && !isOverdue(b, cfg)),
		// Everything currently out with customers, late ones included (the Delivered list); `return` above is only the on-time ones.
		delivered: bookings.filter((b) => b.status === "delivered"),
		overdue: bookings.filter((b) => isOverdue(b, cfg)),
		completed: bookings.filter((b) => b.status === "returned")
	}), [bookings, cfg]);
}

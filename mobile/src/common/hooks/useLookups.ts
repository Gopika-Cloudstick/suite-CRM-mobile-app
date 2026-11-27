import { useAppSelector } from "@/store/hooks";

export const useCfg = () => useAppSelector((s) => s.settings);

export function useBranch() {
	const id = useAppSelector((s) => s.settings.branchId);
	const branches = useAppSelector((s) => s.branches.branches);
	return branches.find((b) => b.id === id) ?? branches[0];
}

export const useUser = () => useAppSelector((s) => s.settings.user);

export const useCustomers = () => useAppSelector((s) => s.customers.customers);

export const useGarments = () => useAppSelector((s) => s.inventory.garments);

export const useBookings = () => useAppSelector((s) => s.bookings.bookings);

export function useCustomer(id: string) {
	return useCustomers().find((c) => c.id === id);
}

export function useGarment(id: string) {
	return useGarments().find((g) => g.id === id);
}

export function useBooking(id: string) {
	return useBookings().find((b) => b.id === id);
}

export function useSalesStaff(role?: string) {
	const staff = useAppSelector((s) => s.staff.staff);
	return staff.filter((s) => s.active && (role ? s.role === role : s.role === "Sales" || s.role === "Branch manager"));
}

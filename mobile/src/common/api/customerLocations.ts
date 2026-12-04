import type { LocationCustomer, LocationFilters, LocationSort, LocationSummary, Paged, PincodeRow } from "@/modules/customerLocations/types/location.types";
import { api } from "./client";

// The same endpoints the website's Customer Locations page uses (all after /users/:id).
export const LOCATION_PATH = "/customer/location";

type Query = Record<string, string | number | undefined>;

// Empty filters are not sent.
const clean = (q: Query): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== ""));

const asPaged = <T>(m: any): Paged<T> => {
	const data: T[] = Array.isArray(m) ? m : Array.isArray(m?.data) ? m.data : [];
	const pages = Number(m?.total_pages);
	return { data, total: Number(m?.total ?? data.length), totalPages: Number.isFinite(pages) && pages > 0 ? pages : undefined };
};

export async function fetchLocationSummary(f: LocationFilters): Promise<LocationSummary> {
	const m = (await api.get(`${LOCATION_PATH}/summary`, clean({ ...f }))).message ?? {};
	return {
		total_customers: Number(m.total_customers ?? 0),
		overall_total: Number(m.overall_total ?? m.total_customers ?? 0),
		without_pincode: Number(m.without_pincode ?? 0),
		unique_pincodes: Number(m.unique_pincodes ?? 0),
		highest: m.highest ?? null,
		lowest: m.lowest ?? null
	};
}

export async function fetchPincodeDistribution(f: LocationFilters, sort: LocationSort, page: number, limit: number): Promise<Paged<PincodeRow>> {
	const r = asPaged<PincodeRow>((await api.get(`${LOCATION_PATH}/distribution`, clean({ ...f, sort, page, limit }))).message);
	return { ...r, data: r.data.map((x) => ({ pincode: String(x.pincode), total_customers: Number(x.total_customers) })) };
}

export async function fetchPincodeCustomers(pincode: string, f: Omit<LocationFilters, "search"> & { search: string }, page: number, limit: number): Promise<Paged<LocationCustomer>> {
	return asPaged<LocationCustomer>((await api.get(`${LOCATION_PATH}/${encodeURIComponent(pincode)}/customers`, clean({ ...f, page, limit }))).message);
}

import { useState } from "react";
import { View } from "react-native";

import { Segmented } from "@/common/components/ui/Chips";
import { SearchFilter } from "@/common/components/ui/FindList";
import { CustomersFilterSheet } from "./CustomersFilterSheet";
import { customerFilterCount, setCustomerKind, setCustomersQuery, useCustomerFilters, useCustomerKind, useCustomersQuery } from "../utils/customersUi";

// Rental / Sale switch and search, drawn inside the Customers page itself (the Screen's fixed `top` block) so they move with the
// page natively while swiping instead of being a separate strip moved by JavaScript over the pager.
export function CustomersTop() {
	const sale = useCustomerKind() === "sale";
	const q = useCustomersQuery();
	const filters = useCustomerFilters();
	const [filterSheet, setFilterSheet] = useState(false);
	const nFilters = customerFilterCount(filters) - (sale && filters.pending ? 1 : 0);

	return (
		<>
			<View>
				<Segmented
					solid
					value={sale ? "sale" : "rental"}
					onChange={(k) => setCustomerKind(k === "sale" ? "sale" : "rental")}
					options={[["rental", "Rental customers"], ["sale", "Sale customers"]]}
				/>
				<SearchFilter value={q} onChange={setCustomersQuery} placeholder="Name, phone or ID" onFilter={() => setFilterSheet(true)} active={nFilters > 0} />
			</View>
			<CustomersFilterSheet visible={filterSheet} rental={!sale} onClose={() => setFilterSheet(false)} />
		</>
	);
}

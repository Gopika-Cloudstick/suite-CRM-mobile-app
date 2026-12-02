import { useState } from "react";
import { Animated, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";

import { Segmented } from "@/common/components/ui/Chips";
import { SearchFilter } from "@/common/components/ui/FindList";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { openTab } from "@/common/utils/openTab";
import { TAB_NAMES, getLastQueue, useActiveTabBy } from "@/common/utils/tabState";
import { useSectionSwipe } from "@/common/hooks/useSectionSwipe";
import { CustomersFilterSheet } from "./CustomersFilterSheet";
import { customerFilterCount, setCustomersQuery, setCustomersTopHeight, useCustomerFilters, useCustomersQuery } from "../utils/customersUi";

const FIRST_CUSTOMERS_PAGE = 6; // Rental customers; Sale customers is the page after it

// Rental / Sale switch and search, drawn once above the pager: they stay put while the two lists slide
// underneath, and slide in from the right when you come from Delivery & Return.
export function CustomersTop({ position }: { position: Animated.AnimatedInterpolation<number> }) {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const sale = useActiveTabBy((p) => p === FIRST_CUSTOMERS_PAGE + 1);
	const q = useCustomersQuery();
	const filters = useCustomerFilters();
	const [filterSheet, setFilterSheet] = useState(false);
	const nFilters = customerFilterCount(filters) - (sale && filters.pending ? 1 : 0);
	// Swiping right on this strip goes straight back to Delivery & Return, on the queue that was open last.
	const toDelivery = useSectionSwipe(undefined, () => { const t = TAB_NAMES[getLastQueue()]; if (t !== "more") openTab(t); });
	const translateX = position.interpolate({ inputRange: [FIRST_CUSTOMERS_PAGE - 1, FIRST_CUSTOMERS_PAGE], outputRange: [width, 0], extrapolate: "clamp" });

	return (
		<>
		<GestureDetector gesture={toDelivery}>
		<Animated.View
			onLayout={(e) => setCustomersTopHeight(e.nativeEvent.layout.height)}
			style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: 12, transform: [{ translateX }] }}
		>
			<View>
				<Segmented
					solid
					value={sale ? "sale" : "rental"}
					onChange={(k) => openTab(k === "sale" ? "salecustomers" : "customers")}
					options={[["rental", "Rental customers"], ["sale", "Sale customers"]]}
				/>
				<SearchFilter value={q} onChange={setCustomersQuery} placeholder="Name, phone or ID" onFilter={() => setFilterSheet(true)} active={nFilters > 0} />
			</View>
		</Animated.View>
		</GestureDetector>
			<CustomersFilterSheet visible={filterSheet} rental={!sale} onClose={() => setFilterSheet(false)} />
			</>
	);
}

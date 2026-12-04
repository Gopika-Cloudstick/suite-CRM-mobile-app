import { useState } from "react";
import { Animated, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";

import { Segmented } from "@/common/components/ui/Chips";
import { SearchFilter } from "@/common/components/ui/FindList";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { openTab } from "@/common/utils/openTab";
import { useLanded } from "@/common/utils/tabState";
import { useSectionSwipe } from "@/common/hooks/useSectionSwipe";
import { CustomersFilterSheet } from "./CustomersFilterSheet";
import { customerFilterCount, setCustomerKind, setCustomersQuery, setCustomersTopHeight, useCustomerFilters, useCustomerKind, useCustomersQuery } from "../utils/customersUi";

const PAGE = 3; // Customers is page 3 of the pager

// Rental / Sale switch and search, drawn once above the pager: they stay put while the two lists slide
// underneath, and slide in from the right when you come from Delivery & Return.
export function CustomersTop({ position }: { position: Animated.AnimatedInterpolation<number> }) {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const sale = useCustomerKind() === "sale";
	// Settled on this page: no transform, so Android hit-tests the strip where it is drawn (an animated transform left the first tap missing).
	const here = useLanded() === PAGE;
	const q = useCustomersQuery();
	const filters = useCustomerFilters();
	const [filterSheet, setFilterSheet] = useState(false);
	const nFilters = customerFilterCount(filters) - (sale && filters.pending ? 1 : 0);
	// A swipe on this strip flips Rental / Sale, and a right swipe on Rental goes back to Delivery & Return.
	const toDelivery = useSectionSwipe(() => setCustomerKind("sale"), () => { if (sale) setCustomerKind("rental"); else openTab("rentals"); });
	const translateX = position.interpolate({ inputRange: [PAGE - 1, PAGE], outputRange: [width, 0], extrapolate: "clamp" });

	return (
		<>
		<GestureDetector gesture={toDelivery}>
		<Animated.View
			onLayout={(e) => setCustomersTopHeight(e.nativeEvent.layout.height)}
			style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 5, backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: 12, ...(here ? {} : { transform: [{ translateX }] }) }}
		>
			<View>
				<Segmented
					solid
					value={sale ? "sale" : "rental"}
					onChange={(k) => setCustomerKind(k === "sale" ? "sale" : "rental")}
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

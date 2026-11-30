import { Animated, View, useWindowDimensions } from "react-native";

import { Segmented } from "@/common/components/ui/Chips";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import { openTab } from "@/common/utils/openTab";
import { useActiveTabBy } from "@/common/utils/tabState";
import { setCustomersQuery, setCustomersTopHeight, useCustomersQuery } from "../utils/customersUi";

const FIRST_CUSTOMERS_PAGE = 6; // Rental customers; Sale customers is the page after it

// Rental / Sale switch and search, drawn once above the pager: they stay put while the two lists slide
// underneath, and slide in from the right when you come from Delivery & Return.
export function CustomersTop({ position }: { position: Animated.AnimatedInterpolation<number> }) {
	const { colors } = useTheme();
	const { width } = useWindowDimensions();
	const sale = useActiveTabBy((p) => p === FIRST_CUSTOMERS_PAGE + 1);
	const q = useCustomersQuery();
	const translateX = position.interpolate({ inputRange: [FIRST_CUSTOMERS_PAGE - 1, FIRST_CUSTOMERS_PAGE], outputRange: [width, 0], extrapolate: "clamp" });

	return (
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
				<SearchBox value={q} onChangeText={setCustomersQuery} placeholder="Name, phone or customer ID" />
			</View>
		</Animated.View>
	);
}

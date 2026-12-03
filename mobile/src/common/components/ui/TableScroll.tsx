import type { ReactNode } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { useScreenSwipe } from "@/common/utils/swipeContext";
import { tableTouch } from "@/common/utils/tableTouch";

interface Props {
	children: ReactNode;
	style?: StyleProp<ViewStyle>;
	onLayout?: () => void;
}

// A table wider than the screen: scrolls sideways with a visible scrollbar. Taller tables scroll with the page.
// It is a gesture-handler scroll view that blocks the screen's tab-swipe, and the swipe also gives way while a finger is on it
// (see tableTouch), so the table always wins the drag.
export function TableScroll({ children, style }: Props) {
	const swipe = useScreenSwipe();
	const release = () => tableTouch.set(0);
	return (
		<ScrollView
			horizontal
			nestedScrollEnabled
			directionalLockEnabled
			bounces={false}
			showsHorizontalScrollIndicator
			persistentScrollbar
			scrollEventThrottle={32}
			style={style}
			block={swipe ?? undefined}
			onTouchStart={() => tableTouch.set(1)}
			onTouchEnd={release}
			onTouchCancel={release}
			onScrollEndDrag={release}
			onMomentumScrollEnd={release}
		>
			{children}
		</ScrollView>
	);
}

import type { ReactNode } from "react";
import { type StyleProp, type ViewStyle, useWindowDimensions } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { useScreenSwipe } from "@/common/utils/swipeContext";
import { tableTouch } from "@/common/utils/tableTouch";

interface Props {
	children: ReactNode;
	style?: StyleProp<ViewStyle>;
	onLayout?: () => void;
	/** The tallest the table gets before its rows scroll up and down inside it (default: 60% of the screen height). */
	maxHeight?: number;
}

// A table that scrolls both ways: sideways when it is wider than the screen, and up and down when it has more rows than fit in
// `maxHeight`, so every record can be reached by swiping on the table itself (a short table is simply as tall as its rows).
// Both are gesture-handler scroll views, the sideways one outside and the up-and-down one inside it, and the outer one blocks the
// screen's tab-swipe; the swipe also gives way while a finger is on the table (see tableTouch), so the table always wins the drag.
export function TableScroll({ children, style, maxHeight }: Props) {
	const swipe = useScreenSwipe();
	const { height } = useWindowDimensions();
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
			<ScrollView
				nestedScrollEnabled
				directionalLockEnabled
				bounces={false}
				showsVerticalScrollIndicator
				persistentScrollbar
				scrollEventThrottle={32}
				style={{ maxHeight: maxHeight ?? Math.round(height * 0.6), flexGrow: 0 }}
				onScrollEndDrag={release}
				onMomentumScrollEnd={release}
			>
				{children}
			</ScrollView>
		</ScrollView>
	);
}

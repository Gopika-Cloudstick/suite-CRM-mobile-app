import { memo, useId } from "react";
import { Animated } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useTheme } from "@/common/theme/ThemeProvider";

interface Props {
	edge: "top" | "bottom";
	/** Height of the fade. */
	size: number;
	/** Distance from that edge of the scroll area (for example the height of a header drawn over its top). */
	offset?: number;
	/** Eased, multi-stop ramp (no visible band where the fade starts). Off by default so existing fades look as before. */
	soft?: boolean;
	opacity: Animated.AnimatedInterpolation<number> | Animated.Value | number;
}

// Smooth-step ramp from solid to clear.
const EASE: [number, number][] = [[0, 1], [0.4, 0.75], [0.7, 0.3], [1, 0]];

// A soft fade into the page background along one edge of a scrolling area, so content slides out of sight gradually
// under a pinned header or a floating bar instead of being cut off hard. It never takes a touch.
export const EdgeFade = memo(function EdgeFade({ edge, size, offset = 0, soft = false, opacity }: Props) {
	const { colors } = useTheme();
	const id = "edge-fade-" + edge + useId().replace(/[^A-Za-z0-9]/g, "");
	const solid = edge === "top" ? 1 : 0; // the stop nearest the edge is solid, the far one clear
	const stops: [number, number][] = soft ? EASE.map(([at, a]) => [at, edge === "top" ? a : 1 - a]) : [[0, solid], [1, 1 - solid]];
	return (
		// Not rasterised to a GPU layer: a layer inside a pager page can stay painted at its old spot (a ghost over the next page) after a swipe.
		<Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, height: size, zIndex: 4, opacity }, edge === "top" ? { top: offset } : { bottom: offset }]}>
			<Svg width="100%" height="100%">
				<Defs>
					<LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
						{stops.map(([at, o]) => <Stop key={at} offset={at} stopColor={colors.bg} stopOpacity={o} />)}
					</LinearGradient>
				</Defs>
				<Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
			</Svg>
		</Animated.View>
	);
});

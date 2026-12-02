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
	opacity: Animated.AnimatedInterpolation<number> | Animated.Value | number;
}

// A soft fade into the page background along one edge of a scrolling area, so content slides out of sight gradually
// under a pinned header or a floating bar instead of being cut off hard. It never takes a touch.
export const EdgeFade = memo(function EdgeFade({ edge, size, offset = 0, opacity }: Props) {
	const { colors } = useTheme();
	const id = "edge-fade-" + edge + useId().replace(/[^A-Za-z0-9]/g, "");
	const solid = edge === "top" ? 1 : 0; // the stop nearest the edge is solid, the far one clear
	return (
		// Rasterised once on the GPU, so fading it never redraws the SVG gradient while the list scrolls under it.
		<Animated.View pointerEvents="none" renderToHardwareTextureAndroid shouldRasterizeIOS style={[{ position: "absolute", left: 0, right: 0, height: size, zIndex: 4, opacity }, edge === "top" ? { top: offset } : { bottom: offset }]}>
			<Svg width="100%" height="100%">
				<Defs>
					<LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
						<Stop offset="0" stopColor={colors.bg} stopOpacity={solid} />
						<Stop offset="1" stopColor={colors.bg} stopOpacity={1 - solid} />
					</LinearGradient>
				</Defs>
				<Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
			</Svg>
		</Animated.View>
	);
});

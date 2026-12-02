import { memo, useState } from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

let counter = 0;

// A colour gradient painted behind a view's content. Put it as the first child of a view that has a plain background colour
// (kept as the fallback) and a border radius, and pass the same radius here. It sizes itself with percentages, so it needs no
// layout pass and no state: a list of avatars draws each one once instead of measuring and re-rendering every row.
export const GradientFill = memo(function GradientFill({ colors, radius = 0, horizontal }: { colors: readonly string[]; radius?: number; horizontal?: boolean }) {
	const [id] = useState(() => "grad" + ++counter);
	return (
		<View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}>
			<Svg width="100%" height="100%">
				<Defs>
					<LinearGradient id={id} x1="0" y1="0" x2={horizontal ? "1" : "0.8"} y2={horizontal ? "0" : "1"}>
						{colors.map((c, i) => <Stop key={i} offset={colors.length > 1 ? i / (colors.length - 1) : 0} stopColor={c} />)}
					</LinearGradient>
				</Defs>
				<Rect x="0" y="0" width="100%" height="100%" rx={radius} ry={radius} fill={`url(#${id})`} />
			</Svg>
		</View>
	);
});

import { usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";

import { setCustomerKind, type CustomerKind } from "./customersUi";

const COMMIT_DISTANCE = 56;
const COMMIT_VELOCITY = 600;
const OPEN = 10000;

// Swipe sideways to move between Rental and Sale customers. Customers is the last page of the main pager, so each side
// listens in ONE direction only: Rental takes a swipe to the left (towards Sale), Sale takes a swipe to the right (back to
// Rental). The other direction is never claimed here, so a swipe right on Rental still goes to the previous main tab.
// This is its own hook and does not change useTabSwipe, which the other screens share.
export function useKindSwipe(kind: CustomerKind) {
	const rental = kind === "rental";
	const gesture = usePanGesture({
		activeOffsetX: rental ? [-14, OPEN] : [-OPEN, 14],
		failOffsetY: [-12, 12],
		onDeactivate: (e) => {
			"worklet";
			if (rental && (e.translationX < -COMMIT_DISTANCE || e.velocityX < -COMMIT_VELOCITY)) scheduleOnRN(setCustomerKind, "sale");
			else if (!rental && (e.translationX > COMMIT_DISTANCE || e.velocityX > COMMIT_VELOCITY)) scheduleOnRN(setCustomerKind, "rental");
		}
	});
	return { gesture };
}

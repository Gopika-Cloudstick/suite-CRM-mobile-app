import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { Dimensions, Keyboard, Platform, TextInput, View } from "react-native";
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

export type ViewRef = ComponentRef<typeof View>;

// Keeps the field being typed in visible above the keyboard.
//
// The keyboard-avoiding view shrinks a screen or sheet so the keyboard no longer covers it, but nothing scrolls the
// focused field into the part that is left. Each scroller (Screen, Sheet, the login form) registers itself here; when
// the keyboard opens, or focus moves to another field while it is open, the one that contains the focused field
// scrolls just far enough to bring it above the keyboard.

type Reveal = (input: NonNullable<ReturnType<typeof TextInput.State.currentlyFocusedInput>>) => Promise<boolean>;

const MARGIN = 16;
// Android sends one keyboard event, when the keyboard starts to open, and no animation timing. Everything that follows the keyboard
// (padding, footer gap) animates over KB_MS so it moves with it instead of snapping; the reveal-scroll waits until that has settled.
export const KB_MS = 220;
export const KB_EASE = Easing.out(Easing.cubic);
const SETTLE_MS = KB_MS + 60;
const scrollers = new Set<Reveal>();
let want = 0; // extra height under the focused field that should be visible too (a dropdown list)
let keyboardTop = Number.POSITIVE_INFINITY; // window y of the top edge of the keyboard; infinite while it is closed
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

// Native layout and scroll code aborts the whole app on a NaN/Infinity, and a throw inside a measure callback is uncaught
// (it is not a promise rejection). So every number is checked and every callback is wrapped: a failed reveal is a no-op.
const ok = (...n: number[]) => n.every((v) => typeof v === "number" && Number.isFinite(v));
const safe = <A extends unknown[]>(fn: (...a: A) => void, fail?: () => void) => (...a: A) => {
	try { fn(...a); } catch { fail?.(); }
};

function run() {
	try {
		const input = TextInput.State.currentlyFocusedInput();
		if (!input) return;
		scrollers.forEach((reveal) => { try { reveal(input).catch(() => {}); } catch {} });
	} catch {}
}

function schedule(delay: number) {
	if (timer) clearTimeout(timer);
	timer = setTimeout(run, delay);
}

function listen() {
	if (listening) return;
	listening = true;
	// Wait for the view to finish shrinking (it follows the keyboard's own animation) before measuring.
	Keyboard.addListener("keyboardDidShow", (e) => { keyboardTop = keyboardEdge(e.endCoordinates); schedule(SETTLE_MS); });
	Keyboard.addListener("keyboardDidChangeFrame", (e) => { if (e.endCoordinates.height > 0) { keyboardTop = keyboardEdge(e.endCoordinates); schedule(SETTLE_MS); } });
	Keyboard.addListener("keyboardDidHide", () => { keyboardTop = Number.POSITIVE_INFINITY; want = 0; });
}

// Call from a field's onFocus: moving between fields while the keyboard stays open fires no keyboard event.
export function revealFocusedInput() {
	revealFocusedInputWithList(0);
}

// Same, for a field with a dropdown list under it: `below` px under the field are kept in view too.
export function revealFocusedInputWithList(below: number) {
	want = below;
	listen();
	if (Number.isFinite(keyboardTop)) schedule(60);
}

// Register a scroller. `box` wraps the scroll view and ends where the visible area ends; `scrollBy` scrolls it by dy.
export function useKeyboardReveal(box: RefObject<ViewRef | null>, scrollBy: (dy: number) => void) {
	const by = useRef(scrollBy);
	useEffect(() => {
		by.current = scrollBy;
	});
	useEffect(() => {
		listen();
		const reveal: Reveal = (input) =>
			new Promise<boolean>((done) => {
				const node = box.current;
				if (!node) return done(false);
				const fail = () => done(false);
				// measureLayout only succeeds when the field is inside this scroller, so several scrollers can coexist.
				input.measureLayout(
					node,
					safe(() => {
						node.measureInWindow(safe((_x: number, top: number, _w: number, height: number) => {
							input.measureInWindow(safe((_ix: number, inputTop: number, _iw: number, inputHeight: number) => {
								if (!ok(top, height, inputTop, inputHeight)) return done(false);
								const bottom = Math.min(keyboardTop, top + height);
								const need = inputTop + inputHeight + MARGIN + want - bottom;
								let dy = 0;
								// Never scroll the field itself off the top just to fit the list.
								if (need > 0) dy = Math.min(need, Math.max(inputTop - top - MARGIN, inputTop + inputHeight + MARGIN - bottom));
								else if (inputTop < top + MARGIN) dy = inputTop - top - MARGIN;
								if (dy !== 0 && ok(dy)) by.current(dy);
								done(true);
							}, fail));
						}, fail));
					}, fail),
					fail
				);
			});
		scrollers.add(reveal);
		return () => {
			scrollers.delete(reveal);
		};
	}, [box]);
}

// True while the keyboard is open.
export function useKeyboardOpen() {
	const [open, setOpen] = useState(false);
	useEffect(() => {
		const a = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setOpen(true));
		const b = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setOpen(false));
		return () => {
			a.remove();
			b.remove();
		};
	}, []);
	return open;
}

// How far the keyboard covers the bottom of `ref`'s view, for padding that view so its content ends above the keyboard.
//
// Android only (iOS keeps KeyboardAvoidingView). KeyboardAvoidingView is unreliable on Android with edge-to-edge: whether the window
// itself also shrinks for the keyboard differs between Expo Go and a release build, so it left a gap above the keyboard in one and
// hid the bottom bar under it in the other. This measures where the view really ends and where the keyboard really starts, so it is
// right whichever way the window behaves. The padding sits inside the view, so it never changes the view's own measured frame.
export function useKeyboardOverlap(ref: RefObject<ViewRef | null>) {
	const [pad, setPad] = useState(0);
	const padSV = useSharedValue(0);
	const openSV = useSharedValue(0);
	const kbOpen = useKeyboardOpen();
	// The padding and the footer gap follow the keyboard on the UI thread, over the keyboard's own opening time, instead of snapping.
	useEffect(() => { padSV.set(withTiming(pad, { duration: KB_MS, easing: KB_EASE })); }, [pad, padSV]);
	useEffect(() => { openSV.set(withTiming(Platform.OS === "android" && kbOpen ? 1 : 0, { duration: KB_MS, easing: KB_EASE })); }, [kbOpen, openSV]);
	const spacerStyle = useAnimatedStyle(() => ({ height: padSV.get() }));
	const top = useRef(Number.POSITIVE_INFINITY);
	const measure = useRef(() => {});
	useEffect(() => {
		if (Platform.OS !== "android") return;
		measure.current = () => {
			const node = ref.current;
			if (!node) return;
			if (!Number.isFinite(top.current)) return setPad(0);
			try {
				node.measureInWindow((_x, y, _w, h) => {
					const next = Math.round(y + h - top.current);
					// A NaN padding reaches native layout and closes the app; ignore bad measurements.
					if (!Number.isFinite(next)) return;
					const clamped = Math.max(0, next);
					setPad((prev) => (prev === clamped ? prev : clamped));
				});
			} catch {}
		};
		const show = (e: { endCoordinates: { screenY?: number; height: number } }) => {
			top.current = keyboardEdge(e.endCoordinates);
			measure.current();
		};
		const subs = [
			Keyboard.addListener("keyboardDidShow", show),
			Keyboard.addListener("keyboardDidChangeFrame", show),
			Keyboard.addListener("keyboardDidHide", () => { top.current = Number.POSITIVE_INFINITY; setPad(0); }),
		];
		return () => subs.forEach((s) => s.remove());
	}, [ref]);
	const onLayout = useCallback(() => measure.current(), []);
	// `spacerStyle`: an empty animated view at the end of the layout, as tall as the keyboard covers. `open`: 0 to 1 while the keyboard is open (Android).
	return { spacerStyle, open: openSV, onLayout };
}

// Window y of the keyboard's top edge. Android does not always report `screenY`, so fall back to screen height minus keyboard height
// (the keyboard sits at the very bottom of the screen, over the navigation bar). Infinite when closed or unknowable.
function keyboardEdge(c: { screenY?: number; height?: number }) {
	if (!c.height || !(c.height > 0)) return Number.POSITIVE_INFINITY;
	if (typeof c.screenY === "number" && Number.isFinite(c.screenY) && c.screenY > 0) return c.screenY;
	const edge = Dimensions.get("screen").height - c.height;
	return Number.isFinite(edge) && edge > 0 ? edge : Number.POSITIVE_INFINITY;
}

import { useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { Keyboard, Platform, TextInput, View } from "react-native";

export type ViewRef = ComponentRef<typeof View>;

// Keeps the field being typed in visible above the keyboard.
//
// The keyboard-avoiding view shrinks a screen or sheet so the keyboard no longer covers it, but nothing scrolls the
// focused field into the part that is left. Each scroller (Screen, Sheet, the login form) registers itself here; when
// the keyboard opens, or focus moves to another field while it is open, the one that contains the focused field
// scrolls just far enough to bring it above the keyboard.

type Reveal = (input: NonNullable<ReturnType<typeof TextInput.State.currentlyFocusedInput>>) => Promise<boolean>;

const MARGIN = 16;
const scrollers = new Set<Reveal>();
let want = 0; // extra height under the focused field that should be visible too (a dropdown list)
let keyboardTop = Number.POSITIVE_INFINITY; // window y of the top edge of the keyboard; infinite while it is closed
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function run() {
	const input = TextInput.State.currentlyFocusedInput();
	if (!input) return;
	scrollers.forEach((reveal) => { reveal(input).catch(() => {}); });
}

function schedule(delay: number) {
	if (timer) clearTimeout(timer);
	timer = setTimeout(run, delay);
}

function listen() {
	if (listening) return;
	listening = true;
	// Wait for the view to finish shrinking (it follows the keyboard's own animation) before measuring.
	Keyboard.addListener("keyboardDidShow", (e) => { keyboardTop = e.endCoordinates.screenY; schedule(120); });
	Keyboard.addListener("keyboardDidChangeFrame", (e) => { if (e.endCoordinates.height > 0) { keyboardTop = e.endCoordinates.screenY; schedule(120); } });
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
				// measureLayout only succeeds when the field is inside this scroller, so several scrollers can coexist.
				input.measureLayout(
					node,
					() => {
						node.measureInWindow((_x, top, _w, height) => {
							input.measureInWindow((_ix, inputTop, _iw, inputHeight) => {
								const bottom = Math.min(keyboardTop, top + height);
								const need = inputTop + inputHeight + MARGIN + want - bottom;
								// Never scroll the field itself off the top just to fit the list.
								if (need > 0) by.current(Math.min(need, Math.max(inputTop - top - MARGIN, inputTop + inputHeight + MARGIN - bottom)));
								else if (inputTop < top + MARGIN) by.current(inputTop - top - MARGIN);
								done(true);
							});
						});
					},
					() => done(false)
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

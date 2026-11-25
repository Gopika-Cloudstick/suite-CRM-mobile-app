import { createContext, useContext, useMemo, type ReactNode } from "react";

import { darkColors, lightColors, type Palette } from "./tokens";
import { useAppSelector } from "@/store/hooks";

interface ThemeValue {
	colors: Palette;
	dark: boolean;
}

const ThemeContext = createContext<ThemeValue>({ colors: lightColors, dark: false });

export function ThemeProvider({ children }: { children: ReactNode }) {
	const pref = useAppSelector((s) => s.settings.theme);
	// Light is the default; dark only when the user explicitly turns it on (device theme is ignored).
	const dark = pref === "dark";
	const value = useMemo(() => ({ colors: dark ? darkColors : lightColors, dark }), [dark]);
	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);


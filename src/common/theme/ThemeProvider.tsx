import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";

import { darkColors, lightColors, type Palette } from "./tokens";
import { useAppSelector } from "@/store/hooks";

interface ThemeValue {
	colors: Palette;
	dark: boolean;
}

const ThemeContext = createContext<ThemeValue>({ colors: lightColors, dark: false });

export function ThemeProvider({ children }: { children: ReactNode }) {
	const system = useColorScheme();
	const pref = useAppSelector((s) => s.settings.theme);
	const dark = pref === "system" ? system === "dark" : pref === "dark";
	const value = useMemo(() => ({ colors: dark ? darkColors : lightColors, dark }), [dark]);
	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);


import { useEffect, useState } from "react";

export type ThemeMode = "dark" | "light";

const STORAGE_KEY = "flex-clone.theme";

/** Tema guardado por la persona; el oscuro (el de Flex) por defecto. */
export function readThemeMode(): ThemeMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyThemeMode(mode: ThemeMode, root: HTMLElement = document.documentElement) {
  root.classList.toggle("dark", mode === "dark");
  root.style.colorScheme = mode;
}

export function useThemeMode(): [ThemeMode, (mode: ThemeMode) => void] {
  const [mode, setMode] = useState<ThemeMode>(readThemeMode);
  useEffect(() => {
    applyThemeMode(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Sin almacenamiento (modo privado): el tema vale solo para esta pestaña.
    }
  }, [mode]);
  return [mode, setMode];
}

import { useEffect, useSyncExternalStore } from "react";
import { storedTokens } from "./storedTokens";
import { useAppDispatch, useAppSelector } from "store";
import { setTheme } from "store/themeSlice";

export function useWindowWidth(): number {
  return useSyncExternalStore(
    (callback: () => void) => {
      window.addEventListener("resize", callback);
      return () => window.removeEventListener("resize", callback);
    },
    () => window.innerWidth,
  );
}

export function useTheme() {
  const storedTheme = useAppSelector((state) => state.theme);
  const dispatch = useAppDispatch();

  useEffect(() => {
    const root = document.getElementById("root");
    if (!root) return;
    if (!storedTheme) {
      const localStoredTheme = storedTokens.theme.getToken();

      let internalTheme = localStoredTheme;
      if (!internalTheme) {
        const initialTheme = "system";
        storedTokens.theme.setToken(initialTheme);
        internalTheme = initialTheme;
      }

      root.classList.remove("light", "dark");

      if (internalTheme === "system") {
        const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        dispatch(setTheme(internalTheme));
        root.classList.add(systemTheme);
        return;
      }

      root.classList.add(internalTheme);
    } else {
      root.classList.remove("light", "dark");
      if (storedTheme.theme === "system") {
        const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        root.classList.add(systemTheme);
        return;
      }

      root.classList.add(storedTheme.theme);
    }
  }, [storedTheme]);

  return storedTheme;
}

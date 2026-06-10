import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ButtonColorType } from "antd/es/button";

export type T_Theme = {
  theme: "system" | "light" | "dark";
  colorScheme: "monochrome" | Exclude<ButtonColorType, "default">;
};

const initialData: T_Theme = {
  theme: "system",
  colorScheme: "monochrome",
};

export const themeSlice = createSlice({
  name: "pageTitle",
  initialState: initialData,
  reducers: {
    setTheme: (state, { payload }: PayloadAction<T_Theme["theme"]>) => {
      state.theme = payload;
    },
    setColorScheme: (state, { payload }: PayloadAction<T_Theme["colorScheme"]>) => {
      state.colorScheme = payload;
    },
  },
});

export const { setTheme, setColorScheme } = themeSlice.actions;

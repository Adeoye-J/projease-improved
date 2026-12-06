import { createSlice } from "@reduxjs/toolkit";

// Reducers stay pure: the <html class="dark"> toggle and localStorage write happen in App (see useThemeSync).
const readTheme = () => {
    try {
        const saved = localStorage.getItem("theme");
        if (saved === "light" || saved === "dark") return saved;
    } catch { /* storage unavailable */ }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

const themeSlice = createSlice({
    name: "theme",
    initialState: { theme: readTheme() },
    reducers: {
        toggleTheme: (state) => {
            state.theme = state.theme === "light" ? "dark" : "light";
        },
        setTheme: (state, action) => {
            state.theme = action.payload;
        },
    },
});

export const { toggleTheme, setTheme } = themeSlice.actions;
export default themeSlice.reducer;

import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { CssBaseline, ThemeProvider } from "@mui/material"
import "@fontsource/roboto/300.css"
import "@fontsource/roboto/400.css"
import "@fontsource/roboto/500.css"
import "@fontsource/roboto/700.css"
import App from "@/App"
import theme, { BODY_BACKGROUND } from "@/theme"

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <GlobalBackground />
            <App />
        </ThemeProvider>
    </StrictMode>,
)

// Fixed so the gradient doesn't shift as content scrolls -- matches the old
// `background-attachment: fixed` behavior from index.css.
function GlobalBackground() {
    return (
        <div
            style={{
                position: "fixed",
                inset: 0,
                zIndex: -1,
                background: BODY_BACKGROUND,
            }}
        />
    )
}

// Prevent right-click context menu
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Prevent keyboard shortcuts like Ctrl+R / F5 refresh, Ctrl+P, etc.
document.addEventListener('keydown', (e) => {
    if (
        e.key === 'F5' ||
        (e.ctrlKey && e.key === 'r') ||
        (e.ctrlKey && e.key === 'p') ||
        (e.altKey && e.key === 'F4') // Note: OS may catch Alt+F4 before JS
    ) {
        e.preventDefault();
    }
});

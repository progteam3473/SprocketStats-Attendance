import { createTheme } from "@mui/material/styles"

// Ported from the old index.css oklch variables. Two purple families were
// already in use: a vivid accent (~302°, the body gradient) and a muted
// neutral (~265°, chrome/text/borders). The old "contrast" accent was green
// (oklch(0.7 0.15 140)) -- that was never intentional, so it's replaced here
// with the vivid accent hue instead. Red stays for errors; everything else
// is purple.
//
// MUI's palette goes through its own color-manipulation utilities (alpha,
// darken, contrastText, ...) which only parse hex/rgb/hsl -- not oklch() --
// so every value below is the precomputed sRGB hex of the oklch color named
// in its comment. The raw oklch strings still drive BODY_BACKGROUND, which
// is plain CSS the browser parses natively, untouched by MUI.
const accent = "#b086eb" // oklch(0.7 0.15 302)
const accentDark = "#734ba4" // oklch(0.5 0.14 302)

export const BODY_BACKGROUND =
    "radial-gradient(1200px 600px at 80% -10%, oklch(0.35 0.1 302 / 0.5), transparent 60%), " +
    "radial-gradient(900px 500px at 10% 110%, oklch(0.3 0.06 265 / 0.35), transparent 60%), " +
    "#501685"

const theme = createTheme({
    palette: {
        mode: "dark",
        primary: {
            main: accent,
            dark: accentDark,
            contrastText: "#0d0912", // oklch(0.15 0.02 302)
        },
        error: {
            main: "#ef4444", // unchanged from the old text-red-500 usage
        },
        background: {
            // Paper is the card surface; default is layered under the body
            // gradient (set separately, see BODY_BACKGROUND) so it can stay
            // fixed/attached rather than living on the theme.
            default: "#0f141d", // oklch(0.19 0.02 265)
            paper: "rgba(15, 20, 29, 0.92)", // oklch(0.19 0.02 265) @ 92%
        },
        text: {
            primary: "#e4e8ef", // oklch(0.93 0.01 265)
            secondary: "#989fab", // oklch(0.7 0.02 265)
        },
        divider: "#303540", // oklch(0.33 0.02 265)
    },
    shape: {
        borderRadius: 12,
    },
    typography: {
        fontFamily: '"Roboto", sans-serif',
        h1: {
            fontSize: "1.875rem",
            fontWeight: 700,
            color: "#f8f8f8", // oklch(0.98 0 0)
        },
    },
    components: {
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: "none",
                    backdropFilter: "blur(4px)",
                },
            },
        },
        MuiButton: {
            styleOverrides: {
                root: {
                    textTransform: "none",
                    fontWeight: 600,
                    borderRadius: 8,
                },
            },
            defaultProps: {
                disableElevation: true,
            },
        },
        MuiTextField: {
            defaultProps: {
                autoComplete: "off",
            },
        },
    },
})

export default theme

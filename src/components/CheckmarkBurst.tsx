import { keyframes } from "@emotion/react"
import { Box } from "@mui/material"
import CheckIcon from "@mui/icons-material/Check"

// Purple stays the dominant color (per design), so this reuses the theme's
// primary accent rather than switching to green for "success" -- see
// theme.ts's note on why green was never actually intentional here.
const GLOW = "rgba(176, 134, 235, 0.5)" // primary.main (#b086eb) as rgba, for the shadow

const popIn = keyframes`
    0% { transform: scale(0); opacity: 0; }
    55% { transform: scale(1.12); opacity: 1; }
    100% { transform: scale(1); opacity: 1; }
`

const ringPulse = keyframes`
    0% { transform: scale(0.75); opacity: 0.7; }
    100% { transform: scale(1.9); opacity: 0; }
`

/**
 * A satisfying (Duolingo-checkin-style) pop-in badge for successful
 * check-ins -- kept smaller/contained rather than a full-screen takeover,
 * and purple instead of green, so it reinforces the kiosk's theme instead
 * of competing with it. `resetKey` should change on every new success
 * (even a repeated message) so a rapid second tap always replays the
 * animation instead of silently updating an already-mounted element.
 */
export default function CheckmarkBurst({ resetKey }: { resetKey: number | string }) {
    return (
        <Box key={resetKey} sx={{ position: "relative", width: 88, height: 88, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Box
                sx={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "50%",
                    border: "3px solid",
                    borderColor: "primary.main",
                    animation: `${ringPulse} 700ms ease-out`,
                }}
            />
            <Box
                sx={{
                    width: 88,
                    height: 88,
                    borderRadius: "50%",
                    bgcolor: "primary.main",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: `0 8px 24px ${GLOW}`,
                    animation: `${popIn} 480ms cubic-bezier(0.34, 1.56, 0.64, 1)`,
                }}
            >
                <CheckIcon sx={{ fontSize: 52, color: "primary.contrastText" }} />
            </Box>
        </Box>
    )
}

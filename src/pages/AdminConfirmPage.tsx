import { useEffect, useRef, useState } from "react"
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material"
import ArrowBackIcon from "@mui/icons-material/ArrowBack"
import ShieldCheckIcon from "@mui/icons-material/VerifiedUser"
import { CARD_ID_LENGTH, digitsOnly } from "@/lib/checkin"
import type { CheckinFlow, Toast } from "@/lib/kioskMachine"

type MemberPendingFlow = Extract<CheckinFlow, { step: "member_pending" }>

/**
 * The admin-countersign screen: shown for the whole member_pending state,
 * entered the instant a member's typed code passes its checksum -- never
 * blocked on the name lookup (flow.name is "loading" until it resolves).
 * Any entry submitted here -- card tap or typed code -- is treated as the
 * admin's credential by useKioskMachine, not a new member starting over.
 * A failed admin attempt loops back to flow.admin === "waiting" with
 * flow.code/name untouched, so the member doesn't need to re-enter anything.
 */
export default function AdminConfirmPage({ flow, toast, onSubmit, onCancel }: {
    flow: MemberPendingFlow
    toast: Toast
    onSubmit: (raw: string) => void
    onCancel: () => void
}) {
    const [raw, setRaw] = useState("")
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        const refocus = () => inputRef.current?.focus()
        refocus()
        window.addEventListener("click", refocus)
        return () => window.removeEventListener("click", refocus)
    }, [])

    // A failed attempt resets admin back to "waiting" -- clear the stale
    // credential so it's obviously a fresh retry, not a resubmit.
    useEffect(() => {
        if (flow.admin === "waiting") setRaw("")
    }, [flow.admin])

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        const value = raw.trim()
        setRaw("")
        if (value) onSubmit(value)
    }

    return (
        <Box sx={{ position: "relative", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", px: 2, py: 4, gap: 3 }}>
            <Button
                onClick={onCancel}
                startIcon={<ArrowBackIcon fontSize="small" />}
                color="inherit"
                size="small"
                sx={{ position: "absolute", top: 16, left: 16 }}
            >
                Not you? Go back
            </Button>

            <Stack sx={{ alignItems: "center", gap: 0.5, textAlign: "center" }}>
                <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 2 }}>
                    SPROCKETSTATS
                </Typography>
                <Typography variant="h1">Attendance Kiosk</Typography>
            </Stack>

            <Paper
                component="form"
                onSubmit={handleSubmit}
                variant="outlined"
                sx={{ width: "100%", maxWidth: 420, p: 3, display: "flex", flexDirection: "column", gap: 2 }}
            >
                <Stack direction="row" sx={{ alignItems: "center", gap: 1.5 }}>
                    <ShieldCheckIcon color="primary" fontSize="medium" />
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>Admin confirmation</Typography>
                        <Typography variant="body1" sx={{ px: 0.25, color: "primary.main", fontWeight: 600 }}>
                            {flow.name === "loading" ? "Looking up…" : flow.name}
                        </Typography>
                    </Box>
                </Stack>

                <Typography variant="body2" color="text.secondary">
                    Have an admin tap their card, or enter their code, to confirm
                    the check-in.
                </Typography>

                <TextField
                    inputRef={inputRef}
                    type="password"
                    value={raw}
                    onChange={(e) => setRaw(digitsOnly(e.target.value))}
                    onBlur={() => inputRef.current?.focus()}
                    placeholder="Admin card tap or code"
                    autoFocus
                    fullWidth
                    disabled={flow.admin === "confirming"}
                    slotProps={{ htmlInput: { inputMode: "numeric", pattern: "[0-9]*", maxLength: CARD_ID_LENGTH } }}
                />

                <Button
                    type="submit"
                    variant="contained"
                    disabled={flow.admin === "confirming" || !raw.trim()}
                    startIcon={<ShieldCheckIcon />}
                    size="large"
                >
                    {flow.admin === "confirming" ? "Checking in…" : "Check in / out"}
                </Button>

                {toast?.kind === "error" && <Alert severity="error">{toast.message}</Alert>}
            </Paper>
        </Box>
    )
}

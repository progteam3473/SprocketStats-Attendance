import { useEffect, useRef, useState } from "react"
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material"
import KeyIcon from "@mui/icons-material/VpnKey"
import ShieldCheckIcon from "@mui/icons-material/VerifiedUser"
import { CARD_ID_LENGTH, digitsOnly } from "@/lib/checkin"
import type { Toast } from "@/lib/kioskMachine"

/**
 * First-startup screen: an admin taps their card or types their offline
 * code once. Both arrive the same way -- see useKioskMachine's submitEntry
 * -- this page just owns the raw buffer and hands complete entries off.
 */
export default function SetupPage({ authorizing, toast, onSubmit }: {
    authorizing: boolean
    toast: Toast
    onSubmit: (raw: string) => void
}) {
    const [raw, setRaw] = useState("")
    const inputRef = useRef<HTMLInputElement>(null)

    // Keeps the field ready for a card tap (once IPC lands) or a keyboard
    // without requiring a click first.
    useEffect(() => {
        const refocus = () => inputRef.current?.focus()
        refocus()
        window.addEventListener("click", refocus)
        return () => window.removeEventListener("click", refocus)
    }, [])

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        const value = raw.trim()
        setRaw("")
        if (value) onSubmit(value)
    }

    return (
        <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", px: 2, py: 4, gap: 3 }}>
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
                        <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1 }}>
                            KIOSK SETUP
                        </Typography>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            Authorize this kiosk
                        </Typography>
                    </Box>
                </Stack>

                <Typography variant="body2" color="text.secondary">
                    Tap an admin's card, or type their offline code, to unlock this
                    device for attendance check-ins. It stays authorized until it's
                    logged out.
                </Typography>

                <TextField
                    inputRef={inputRef}
                    type="password"
                    value={raw}
                    onChange={(e) => setRaw(digitsOnly(e.target.value))}
                    onBlur={() => inputRef.current?.focus()}
                    placeholder="Card tap or offline code"
                    autoFocus
                    fullWidth
                    disabled={authorizing}
                    slotProps={{
                        input: { startAdornment: <KeyIcon fontSize="small" sx={{ mr: 1, color: "text.secondary" }} /> },
                        htmlInput: { inputMode: "numeric", pattern: "[0-9]*", maxLength: CARD_ID_LENGTH },
                    }}
                />

                <Button
                    type="submit"
                    variant="contained"
                    disabled={authorizing || !raw.trim()}
                    startIcon={<ShieldCheckIcon />}
                    size="large"
                >
                    {authorizing ? "Authorizing…" : "Authorize kiosk"}
                </Button>

                {toast?.kind === "error" && <Alert severity="error">{toast.message}</Alert>}
            </Paper>
        </Box>
    )
}

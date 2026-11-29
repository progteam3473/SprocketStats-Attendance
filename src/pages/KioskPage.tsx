import { useState } from "react"
import { Box, Button, Paper, Stack, Typography } from "@mui/material"
import ContactlessIcon from "@mui/icons-material/Contactless"
import CancelIcon from "@mui/icons-material/Cancel"
import CheckmarkBurst from "@/components/CheckmarkBurst"
import SegmentedCodeInput from "@/components/SegmentedCodeInput"
import type { Toast } from "@/lib/kioskMachine"

/**
 * The main "ready to tap" screen. Card taps arrive via Tauri IPC and go
 * straight to onSubmit without touching the segmented input. The input here
 * is only for members typing their offline code when they don't have their
 * card.
 */
export default function KioskPage({ verifying, toast, onSubmit, onDeauthorize }: {
    verifying: boolean
    toast: Toast
    onSubmit: (raw: string) => void
    onDeauthorize: () => void
}) {
    const [code, setCode] = useState("")

    function handleSubmit() {
        const value = code.trim()
        setCode("")
        if (value) onSubmit(value)
    }

    return (
        <Box sx={{ position: "relative", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", px: 2, py: 4, gap: 3 }}>
            <Stack sx={{ alignItems: "center", gap: 0.5, textAlign: "center" }}>
                <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 2 }}>
                    SPROCKETSTATS
                </Typography>
                <Typography variant="h1">Attendance Kiosk</Typography>
            </Stack>

            <Paper variant="outlined" sx={{ width: "100%", maxWidth: 560, p: 4, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                {toast?.kind === "success" ? (
                    <Stack sx={{ alignItems: "center", gap: 2, py: 2, textAlign: "center" }}>
                        <CheckmarkBurst resetKey={toast.key} />
                        <Typography variant="h4" sx={{ fontWeight: 700 }}>{toast.message}</Typography>
                    </Stack>
                ) : toast?.kind === "error" ? (
                    <Stack sx={{ alignItems: "center", gap: 2, py: 2, textAlign: "center" }}>
                        <CancelIcon color="error" sx={{ fontSize: 64 }} />
                        <Typography variant="h5" sx={{ fontWeight: 700 }}>{toast.message}</Typography>
                    </Stack>
                ) : (
                    <Stack sx={{ alignItems: "center", gap: 2, py: 2, textAlign: "center" }}>
                        <ContactlessIcon sx={{ fontSize: 64, color: "text.primary" }} />
                        <Box>
                            <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1 }}>
                                CHECK IN / CHECK OUT
                            </Typography>
                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                {verifying ? "Checking…" : "Ready to tap"}
                            </Typography>
                        </Box>
                    </Stack>
                )}

                <Stack sx={{ width: "100%", alignItems: "center", gap: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">No card? Enter your 8-digit code</Typography>
                    <SegmentedCodeInput value={code} onChange={setCode} onSubmit={handleSubmit} disabled={verifying} />
                </Stack>
            </Paper>

            <Button onClick={onDeauthorize} color="inherit" size="small">
                Deauthorize this kiosk
            </Button>
        </Box>
    )
}

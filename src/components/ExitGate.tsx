import { useEffect, useState } from "react"
import { Alert, Box, Button, Dialog, Stack, Typography } from "@mui/material"
import ShieldAlertIcon from "@mui/icons-material/GppMaybe"
import { exitApp } from "@/lib/tauri"

/**
 * Confirmation overlay opened by the hidden exit sequence (see
 * useHiddenExitSequence). The sequence being hard to find is the only gate
 * here -- once someone's typed it, a plain yes/no is all that stands
 * between them and closing the kiosk.
 */
export default function ExitGate({ onCancel }: { onCancel: () => void }) {
    const [exiting, setExiting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        function handleKeydown(e: KeyboardEvent) {
            if (e.key === "Escape") onCancel()
        }
        window.addEventListener("keydown", handleKeydown)
        return () => window.removeEventListener("keydown", handleKeydown)
    }, [onCancel])

    async function handleConfirm() {
        if (exiting) return
        setExiting(true)
        setError(null)
        try {
            await exitApp()
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to exit")
            setExiting(false)
        }
    }

    return (
        <Dialog open onClose={onCancel} maxWidth="xs" fullWidth>
            <Box sx={{ p: 3, display: "flex", flexDirection: "column", gap: 2 }}>
                <Stack direction="row" sx={{ alignItems: "center", gap: 1.5 }}>
                    <ShieldAlertIcon color="primary" fontSize="medium" />
                    <Box>
                        <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1 }}>
                            KIOSK EXIT
                        </Typography>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            Close the kiosk app?
                        </Typography>
                    </Box>
                </Stack>

                <Stack direction="row" sx={{ gap: 1.5 }}>
                    <Button
                        onClick={() => void handleConfirm()}
                        disabled={exiting}
                        variant="contained"
                        fullWidth
                        size="large"
                    >
                        {exiting ? "Exiting…" : "Exit kiosk"}
                    </Button>
                    <Button onClick={onCancel} disabled={exiting} color="inherit">
                        Cancel
                    </Button>
                </Stack>

                {error && <Alert severity="error">{error}</Alert>}
            </Box>
        </Dialog>
    )
}

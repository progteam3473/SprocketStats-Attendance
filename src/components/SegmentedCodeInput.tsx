import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react"
import { Box, IconButton, Tooltip } from "@mui/material"
import VisibilityIcon from "@mui/icons-material/Visibility"
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff"
import ArrowForwardIcon from "@mui/icons-material/ArrowForward"
import { digitsOnly, OFFLINE_CODE_LENGTH } from "@/lib/checkin"

export default function SegmentedCodeInput({ value, onChange, onSubmit, disabled }: {
    value: string
    onChange: (v: string) => void
    onSubmit: () => void
    disabled?: boolean
}) {
    const [hidden, setHidden] = useState(true)
    const refs = useRef<(HTMLInputElement | null)[]>([])

    const digits = value.padEnd(OFFLINE_CODE_LENGTH, " ").split("").slice(0, OFFLINE_CODE_LENGTH)
    const canSubmit = value.length === OFFLINE_CODE_LENGTH

    function focus(i: number) {
        refs.current[Math.max(0, Math.min(OFFLINE_CODE_LENGTH - 1, i))]?.focus()
    }

    function handleChange(i: number, raw: string) {
        const digit = digitsOnly(raw).slice(-1)
        if (!digit) return
        const next = value.slice(0, i) + digit + value.slice(i + 1)
        onChange(next.slice(0, OFFLINE_CODE_LENGTH))
        if (i < OFFLINE_CODE_LENGTH - 1) focus(i + 1)
    }

    function handleKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Backspace") {
            e.preventDefault()
            if (digits[i].trim()) {
                onChange(value.slice(0, i) + value.slice(i + 1))
            } else if (i > 0) {
                focus(i - 1)
                onChange(value.slice(0, i - 1) + value.slice(i))
            }
        } else if (e.key === "ArrowLeft") {
            e.preventDefault()
            focus(i - 1)
        } else if (e.key === "ArrowRight") {
            e.preventDefault()
            focus(i + 1)
        } else if (e.key === "Enter" && canSubmit) {
            onSubmit()
        }
    }

    function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
        e.preventDefault()
        const pasted = digitsOnly(e.clipboardData.getData("text")).slice(0, OFFLINE_CODE_LENGTH)
        onChange(pasted)
        focus(Math.min(pasted.length, OFFLINE_CODE_LENGTH - 1))
    }

    const cellSx = {
        width: 44,
        height: 52,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
    }

    return (
        <Box sx={{ display: "inline-flex", borderRadius: 1.5, overflow: "hidden", border: "1px solid", borderColor: "divider" }}>
            {/* Eye toggle */}
            <Tooltip title={hidden ? "Show code" : "Hide code"}>
                <Box
                    component="span"
                    sx={{
                        ...cellSx,
                        border: "none",
                        borderRight: "1px solid",
                        borderRightColor: "divider",
                    }}
                >
                    <IconButton
                        size="small"
                        onClick={() => setHidden(h => !h)}
                        disabled={disabled}
                        tabIndex={-1}
                        sx={{ color: "text.secondary" }}
                    >
                        {hidden ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                </Box>
            </Tooltip>

            {/* Digit cells */}
            {digits.map((d, i) => (
                <Box
                    key={i}
                    component="input"
                    ref={(el) => { refs.current[i] = el as HTMLInputElement | null }}
                    value={hidden && d.trim() ? "•" : d.trim()}
                    onChange={(e) => handleChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e as KeyboardEvent<HTMLInputElement>)}
                    onPaste={handlePaste}
                    onFocus={(e) => e.target.select()}
                    inputMode="numeric"
                    maxLength={1}
                    disabled={disabled}
                    autoComplete="off"
                    sx={{
                        width: 44,
                        height: 52,
                        textAlign: "center",
                        fontSize: hidden ? "1.1rem" : "1.4rem",
                        fontWeight: 700,
                        fontFamily: "monospace",
                        border: "none",
                        borderLeft: i === 0 ? "none" : "1px solid",
                        borderColor: "divider",
                        bgcolor: "background.paper",
                        color: "text.primary",
                        outline: "none",
                        cursor: disabled ? "not-allowed" : "text",
                        opacity: disabled ? 0.5 : 1,
                        transition: "background-color 0.15s",
                        "&:focus": {
                            bgcolor: "action.hover",
                        },
                    }}
                />
            ))}

            {/* Enter button */}
            <Tooltip title="Submit">
                <Box
                    component="span"
                    sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 52,
                        height: 52,
                        borderLeft: "1px solid",
                        borderColor: "divider",
                        bgcolor: canSubmit && !disabled ? "primary.main" : "action.disabledBackground",
                        transition: "background-color 0.2s",
                    }}
                >
                    <IconButton
                        size="small"
                        onClick={onSubmit}
                        disabled={!canSubmit || disabled}
                        tabIndex={-1}
                        sx={{
                            color: canSubmit && !disabled ? "primary.contrastText" : "text.disabled",
                            "&:hover": { bgcolor: "transparent" },
                        }}
                    >
                        <ArrowForwardIcon fontSize="small" />
                    </IconButton>
                </Box>
            </Tooltip>
        </Box>
    )
}

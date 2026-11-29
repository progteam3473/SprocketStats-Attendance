import { useEffect } from "react"

// Not a modifier chord: RFID scans and the on-screen code fields already
// pump raw keystrokes through this app, and a chord risks getting eaten by
// an HID reader that doesn't emit clean modifier up/down events. A plain
// typed phrase sidesteps that and only ever collides with a real scan/code
// by coincidence -- offline codes and RFID ids are numeric, this isn't.
const EXIT_SEQUENCE = "InKottenWeTrust"
// Matching is case-insensitive (buffer is accumulated lowercase below), so
// compare against a lowercased target rather than EXIT_SEQUENCE itself.
const EXIT_SEQUENCE_LOWER = EXIT_SEQUENCE.toLowerCase()

// How many mistakes (wrong / extra / missing characters) are forgiven.
const MAX_EDIT_DISTANCE = 2

// Buffer can run a couple characters longer than the target so an extra
// (inserted) keystroke doesn't push a real match out the front.
const BUFFER_MAX_LENGTH = EXIT_SEQUENCE_LOWER.length + MAX_EDIT_DISTANCE

// Standard Levenshtein distance: minimum number of single-character
// substitutions, insertions, or deletions to turn `a` into `b`. This is
// what lets a typo'd, truncated, or padded exit phrase still match --
// "wrong", "missing", and "extra" characters are exactly those three edit
// operations.
function levenshtein(a: string, b: string): number {
    const rows = a.length + 1
    const cols = b.length + 1
    const dist: number[] = new Array(rows * cols)
    for (let i = 0; i < rows; i++) dist[i * cols] = i
    for (let j = 0; j < cols; j++) dist[j] = j
    for (let i = 1; i < rows; i++) {
        for (let j = 1; j < cols; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1
            dist[i * cols + j] = Math.min(
                dist[(i - 1) * cols + j] + 1, // deletion
                dist[i * cols + (j - 1)] + 1, // insertion
                dist[(i - 1) * cols + (j - 1)] + cost, // substitution
            )
        }
    }
    return dist[rows * cols - 1]
}

/**
 * Listens globally (independent of focus) for EXIT_SEQUENCE typed in
 * sequence (allowing up to MAX_EDIT_DISTANCE typos -- wrong, extra, or
 * missing characters) and fires onTriggered. Reaching the overlay this
 * opens is not itself the security boundary -- it still requires a valid
 * kiosk code to actually exit (see ExitGate.tsx).
 */
export function useHiddenExitSequence(onTriggered: () => void) {
    useEffect(() => {
        let buffer = ""
        function handleKeydown(e: KeyboardEvent) {
            if (e.key.length !== 1) return
            buffer = (buffer + e.key.toLowerCase()).slice(-BUFFER_MAX_LENGTH)
            if (levenshtein(buffer, EXIT_SEQUENCE_LOWER) <= MAX_EDIT_DISTANCE) {
                buffer = ""
                onTriggered()
            }
        }
        window.addEventListener("keydown", handleKeydown)
        return () => window.removeEventListener("keydown", handleKeydown)
    }, [onTriggered])
}

import SetupPage from "@/pages/SetupPage"
import KioskPage from "@/pages/KioskPage"
import AdminConfirmPage from "@/pages/AdminConfirmPage"
import ExitGate from "@/components/ExitGate"
import { useHiddenExitSequence } from "@/lib/useHiddenExitSequence"
import { useKioskMachine } from "@/lib/kioskMachine"

export default function App() {
    const { state, toast, exitGateOpen, submitEntry, cancel, deauthorize, openExitGate, closeExitGate } = useKioskMachine()

    // Scoped to unauthorized only -- openExitGate itself no-ops otherwise
    // (see useKioskMachine), this listener can just stay mounted globally.
    useHiddenExitSequence(openExitGate)

    function renderScreen() {
        if (state.screen === "unauthorized") {
            return <SetupPage authorizing={state.authorizing} toast={toast} onSubmit={submitEntry} />
        }
        if (state.flow.step === "member_pending") {
            return <AdminConfirmPage flow={state.flow} toast={toast} onSubmit={submitEntry} onCancel={cancel} />
        }
        return (
            <KioskPage
                verifying={state.flow.step === "verifying_card"}
                toast={toast}
                onSubmit={submitEntry}
                onDeauthorize={deauthorize}
            />
        )
    }

    return (
        <>
            {renderScreen()}
            {exitGateOpen && <ExitGate onCancel={closeExitGate} />}
        </>
    )
}

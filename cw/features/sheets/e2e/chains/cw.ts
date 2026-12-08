// CognitiveWork's own chain: the features we add to upstream, on one stack and one Desktop app.
// Overlaid into scripts/e2e/chains by cw/brand (ADR 0008); upstream's chains run beside it.
import { chain } from '../chain.ts'
import { sheetsScenarios } from '../cw/sheets-scenarios.ts'
import { signInScenarios } from '../sign-in-scenarios.ts'

chain('cw', [...signInScenarios, ...sheetsScenarios])

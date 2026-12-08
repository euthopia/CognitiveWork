// CognitiveWork's slice of window.api (electron/cw/preload.ts), typed from the preload itself so
// upstream's hand-written Window types stay untouched.
import type { cwApi as CwPreloadApi } from '../../../electron/cw/preload'

export const cwApi = (): typeof CwPreloadApi => window.api as unknown as typeof CwPreloadApi

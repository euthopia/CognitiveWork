// The promotion policy, enforced in the deploy workflow because private repositories on
// GitHub Free have no environment approvals: a version reaches UAT only after it succeeded
// in SIT, Prod only after UAT, and a rollback only to a version that already ran there.
export const ENVIRONMENTS = ['sit', 'uat', 'prod'] as const
export type Environment = (typeof ENVIRONMENTS)[number]
export type Deployment = { environment: string; version: string; state: string }

const PREVIOUS: Record<Environment, Environment | null> = { sit: null, uat: 'sit', prod: 'uat' }
const VERSION = /^cw-v\d+\.\d+\.\d+$/

export function checkPromotion(
  environment: string,
  version: string,
  history: Deployment[],
  rollback = false,
): { ok: true } | { ok: false; reason: string } {
  if (!ENVIRONMENTS.includes(environment as Environment))
    return { ok: false, reason: `Unknown environment "${environment}" (sit, uat or prod)` }
  if (!VERSION.test(version))
    return { ok: false, reason: `"${version}" is not a release tag (cw-vX.Y.Z)` }
  const succeeded = (env: string) =>
    history.some((d) => d.environment === env && d.version === version && d.state === 'success')

  if (rollback) {
    return succeeded(environment)
      ? { ok: true }
      : { ok: false, reason: `Rollback refused: ${version} never ran successfully in ${environment}` }
  }
  const previous = PREVIOUS[environment as Environment]
  if (previous && !succeeded(previous))
    return {
      ok: false,
      reason: `${version} must deploy successfully to ${previous} before ${environment}`,
    }
  return { ok: true }
}

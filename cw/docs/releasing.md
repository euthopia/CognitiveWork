# Delivery: branches, CI, releases, environments and rollback

CognitiveWork is a downstream of [nuphos/nuphos](https://github.com/nuphos/nuphos). Everything
CognitiveWork adds to delivery lives in files upstream never touches: `cw/`, `CHANGELOG.md` and
`.github/workflows/cw-*.yml`. Upstream's own files are not edited, so weekly syncs merge
cleanly. Upstream's workflows are turned off in the repository settings instead, by
**CW Guard**.

## The flow at a glance

```text
feature branch ──PR──► main ──CW Release──► release PR ──merge──► tag cw-vX.Y.Z
                        ▲                                          │ GitHub Release
nuphos/nuphos ──weekly sync PR (merge commit)                      ▼
                                                SIT ──CW Deploy──► UAT ──CW Deploy──► Prod
```

| Workflow         | Runs on                                       | Does                                                                     |
| ---------------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| CW CI            | pull requests into main; called by CW Release | format, plus typecheck, lint and tests for the apps a change touches     |
| CW PR title      | pull requests into main                       | requires a Conventional Commit title                                     |
| CW Release       | Run workflow; push of a release commit        | opens the release PR; then verifies, tags, publishes and deploys to SIT  |
| CW Deploy        | Run workflow; called by CW Release            | deploys a tag to sit, uat or prod under the promotion policy, records it |
| CW Upstream sync | Mondays; Run workflow                         | opens or refreshes the `upstream-sync` PR                                |
| CW Guard         | Mondays; workflow changes on main             | keeps every non-`cw-` workflow disabled                                  |

## Day to day

1. Branch from `main`, commit, push, open a pull request into `main`.
2. Title it as a [Conventional Commit](https://www.conventionalcommits.org/en/v1.0.0/):
   `feat(desktop): split panes by drag`, `fix(backend): reject empty team names`. The title
   becomes the squash commit on `main`, which decides the next version and the changelog line.
   Mark a breaking change with `!` (`feat(api)!: drop v1 routes`) or a `BREAKING CHANGE:`
   paragraph in the description.
3. Wait for **CW CI ok** and **Conventional Commit title**, then **Squash and merge**.

`main` is protected by the **main** ruleset: changes arrive only through pull requests that
pass **CW CI ok** and **Conventional Commit title**, and force pushes and deletion are blocked.
The repository admin can bypass the rules on a pull request for an emergency; use that only
when a check itself is broken. The ruleset, the environment approvals and free Actions minutes
all depend on the repository staying public. Making it private on GitHub Free turns them off.

## Versions and the changelog

- One version for the whole product, [SemVer](https://semver.org/): tags `cw-vX.Y.Z`. The
  `cw-` prefix keeps them apart from upstream's `vX.Y.Z` / `backend-vX.Y.Z` tags. The
  `apps/*/package.json` versions remain upstream's.
- `fix`, `perf` and `revert` give a patch, `feat` a minor, and a breaking change a major.
  `docs`, `ci`, `chore`, `test`, `refactor`, `build` and `style` alone give no release.
- `CHANGELOG.md` gets one line per merged pull request. A merged upstream sync is one line
  under "Upstream", never upstream's hundreds of commits.
- The tag `cw-base` marks the upstream commit the fork started from. The first release
  (`1.0.0`) covers everything after it. Don't move or delete it.
- Tags are immutable: never move, delete or re-push one. To fix a release, publish a new
  version.

### Cut a release

1. **Actions → CW Release → Run workflow** on `main`. Leave **bump** on `auto` unless you
   need to force one.
2. Review the **chore(release): cw-vX.Y.Z** pull request: the CHANGELOG section it adds is
   the release notes. If other PRs merge first, run CW Release again to refresh it.
3. **Squash and merge** it. CW Release then runs the full CI on that exact commit, tags it,
   publishes the GitHub Release and deploys it to SIT.

Locally, `bun cw/release/cli.ts next` prints the version the next release would get.

## Environments: SIT → UAT → Prod

- **SIT** gets every new release automatically.
- **UAT**: Actions → **CW Deploy** → environment `uat`, version `cw-vX.Y.Z`. Allowed only if
  that version deployed successfully to SIT. It then waits for a reviewer to approve it.
- **Prod**: the same with `prod`. Allowed only if that version deployed successfully to UAT, and
  also waits for approval.

The policy is checked before anyone is asked to approve, so an approver only sees valid
promotions. Approvals come from the `approve-uat` and `approve-prod` environments
(Settings → Environments). Add reviewers there as the team grows, and turn on
**Prevent self-review** once more than one person can approve. A rollback goes through the same
approval.

The same tag moves through all three: build an artifact once from the tag, and let only
configuration differ between environments. Every deploy is recorded as a GitHub Deployment
(repository page → **Deployments**), which is also the history the promotion policy checks.
Run CW Deploy from `main`: the policy and `cw/deploy/deploy.sh` always come from `main`, and
only the application comes from the tag.

### Hosting is not chosen yet

Deploys are **dry runs**: the policy, the records and the run summary are real, and nothing is
applied anywhere. To go live:

1. Pick the target (the repo ships `deploy/helm`, `deploy/compose` and `deploy/railway`).
2. Add its branch to `cw/deploy/deploy.sh`. A commented Helm example is there.
3. Store its credentials as repository secrets per environment (`SIT_…`, `UAT_…`, `PROD_…`),
   pass them to the Deploy step in `cw-deploy.yml`, and set the repository variable
   `CW_DEPLOY_TARGET`.
4. Give each environment its own database and storage. Never share Prod data with SIT or UAT.

## Rollback runbook

When Prod (or UAT) is broken by a release:

1. **Roll back the deployment first.** Actions → **CW Deploy** → the broken environment, the
   last good version (see **Deployments** or Releases), **rollback** ticked. A rollback is
   allowed only to a version that already ran successfully in that environment. It skips the
   SIT/UAT chain, because that version has already been through it.
2. **Then fix forward.** Revert the bad pull request on `main` (`git revert <sha>`, PR titled
   `revert: …`) or fix it. Cut a patch release and promote it through SIT → UAT → Prod as
   usual.
3. Data: a rollback redeploys code only. Write database migrations to be backward compatible:
   add first, remove in a later release. Then the previous version still runs against the
   current schema. Take a backup before any Prod release that migrates data.

## Pulling in upstream updates

- Every Monday **CW Upstream sync** points the `upstream-sync` branch at upstream's `main`
  and opens (or refreshes) a pull request titled `feat(upstream): sync nuphos/nuphos to <sha>`.
- Review it, let CI run, then merge it with **Create a merge commit**. **Never squash a sync:**
  the merge commit keeps upstream's history, so the next sync contains only what is new.
- Conflicts, or no token set up: run `cw/scripts/sync-upstream.sh`, resolve, commit, then
  `cw/scripts/sync-upstream.sh --continue`. A branch carrying your resolution is never
  overwritten by the weekly run.
- New upstream workflows arrive enabled. CW Guard disables them as soon as the merge lands.
  The sync PR lists any new ones, so you can see what is arriving.
- The `upstream` git remote is fetch-only, so nothing can be pushed to nuphos/nuphos by
  accident. Contributing a fix back is a separate pull request from a GitHub fork of
  nuphos/nuphos. Upstream requires DCO sign-offs (`git commit -s`).

## One-time setup

- [ ] **CW_SYNC_TOKEN** secret: a fine-grained personal access token for this repository only,
      with Contents, Pull requests and Workflows set to read and write. An expiry of up to a
      year is fine; put a renewal reminder in your calendar.
- [x] Repository settings: squash and merge commits allowed, rebase merges off, squash
      commits use the PR title and description, merged branches deleted. Actions: read-only
      default token, allowed to create pull requests.
- [x] The **main** ruleset and the `approve-uat` / `approve-prod` environments.
- [ ] When hosting is chosen: see "Hosting is not chosen yet" above.

## Cost

Everything here runs on free Linux runners. A typical PR uses a few minutes; a release runs
the full suite once (about half an hour). Nothing runs on a schedule except the weekly sync and
guard (seconds each). Standard runners are free for public repositories. If the repository ever
goes private again, GitHub Free includes 2,000 Linux minutes a month. Upstream's macOS, iOS
and end-to-end jobs are not run here.

# Hosting CognitiveWork for free

How SIT, UAT and Prod run at no cost: Cloudflare at the edge, one Oracle Cloud Always Free
VM per host group behind it. Why this shape: [ADR 0005](adr/0005-free-hosting-cloudflare-edge-free-vm.md).
How releases reach it: [releasing.md](releasing.md).

```text
 Desktop / iOS / Android / browser
        │ https (Cloudflare TLS, WAF, DDoS)
        ▼
 Cloudflare ── Tunnel cw-sit ──┐   Tunnel cw-uat ──┐            Tunnel cw-prod ──┐
   sit-api / sit-runtime       │   uat-api / ...   │            api / runtime    │
   ssh-nonprod (Access) ───┐   │                   │   ssh-prod (Access) ──┐     │
                           ▼   ▼                   ▼                       ▼     ▼
              VM "nonprod" (Oracle Always Free)              VM "prod" (Oracle Always Free)
              /opt/cognitivework/sit  → compose cw-sit        /opt/cognitivework/prod → cw-prod
              /opt/cognitivework/uat  → compose cw-uat
        each stack: backend · runtime · mongo · redis + sentinel · rustfs (Journal) · cloudflared
                         │ files, Skills, nightly backups
                         ▼
                   Cloudflare R2
```

| Environment | API                             | Runtime (pair as `wss://…/acp`) | Host    |
| ----------- | ------------------------------- | ------------------------------- | ------- |
| SIT         | https://sit-api.cognitivexr.app | sit-runtime.cognitivexr.app     | nonprod |
| UAT         | https://uat-api.cognitivexr.app | uat-runtime.cognitivexr.app     | nonprod |
| Prod        | https://api.cognitivexr.app     | runtime.cognitivexr.app         | prod    |

No VM has an open inbound port: the apps are reached through each environment's Tunnel, and SSH
through `ssh-<group>.cognitivexr.app`, which Cloudflare Access opens only to GitHub Actions'
service token (and to you, if you add yourself).

## Set it up

You need a Cloudflare account with `cognitivexr.app` active, an Oracle Cloud account, `gh`
signed in to this repository, and `cloudflared` installed locally (`brew install cloudflared`).
Then run the wizard once per host group. It opens each page, says what to click, captures
what you copy, uploads each environment's `.env` to its host and sets the GitHub secrets and
variables CW Deploy needs:

```bash
cw/deploy/setup-wizard.sh nonprod
```

```bash
cw/deploy/setup-wizard.sh prod
```

What it leaves on your computer, in `cw/deploy/.local/` (git-ignored; keep a copy in your
password manager): each environment's `.env` and each host group's deploy key.

Then cut the first release (Actions → **CW Release**). Merging its pull request builds
`ghcr.io/euthopia/cognitivework-backend:cw-vX.Y.Z` for ARM and x86 and deploys it to SIT.

## First sign-in

Until Resend is set up, sign-in codes come from the backend itself. On the host, as `deploy`:

```bash
cd /opt/cognitivework/sit && CW_VERSION=$(cat deployed-version) docker compose --env-file .env exec backend nuphos-admin bootstrap --email you@example.com --team CognitiveWork
```

It prints the team id and a sign-in code valid for 10 minutes. Put the `ATLAS_ADMIN_TEAM_ID`
it prints into the host's `.env` as `CW_ADMIN_TEAM_ID` to turn on `/admin`. In the app, choose
**Self-hosted? Set API endpoint**, enter the API URL above, then sign in with that email and
code. Pair the runtime in **Settings → Agents** with `wss://<runtime host>/acp` and the
`CW_RUNTIME_AUTH_KEY` from `.env`, then sign it in to Claude or Codex from its console.

## Operate it

| Task                       | How                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Deploy, promote, roll back | Actions → CW Deploy ([releasing.md](releasing.md))                                                                 |
| See what runs              | `cat /opt/cognitivework/<env>/deployed-version`, or the repository's Deployments page                              |
| Logs                       | `cd /opt/cognitivework/<env> && CW_VERSION=$(cat deployed-version) docker compose --env-file .env logs -f backend` |
| Change a setting           | edit `/opt/cognitivework/<env>/.env` (and your local copy), then redeploy the current version                      |
| Backups                    | nightly at 03:17 UTC to R2 `cognitivework-backups/<env>/`, kept 30 days; log in `backup.log`                       |

### Restore from a backup

Rehearse this monthly on SIT. With the stack running and `CW_VERSION` exported as above:

```bash
docker run --rm -e AWS_ACCESS_KEY_ID=$R2_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY=$R2_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION=auto amazon/aws-cli:2.43.3 s3 cp s3://cognitivework-backups/<env>/mongo/<stamp>.archive.gz - --endpoint-url $R2_ENDPOINT | docker compose --env-file .env exec -T mongo mongorestore --archive --gzip --drop
```

The Journal volume restores the same way, from `<env>/journal/<stamp>.tar.gz` into the
`cw-<env>_rustfs-data` volume, with the `rustfs` service stopped.

## Limits of the free setup, and the way out

- **One VM per group, no failover.** A VM reboot is downtime. Fine for SIT, UAT and design
  partners; Prod moves to paid redundant hosting before Phase 2 (ADR 0005). The same images,
  compose file and Tunnels run unchanged on a Hetzner VM. Kubernetes uses upstream's Helm chart.
- **Oracle may reclaim idle Always Free VMs**, and ARM capacity varies. Backups bound the loss
  to a day; the wizard can rebuild a host in about 30 minutes.
- **Free tier ceilings:** R2 has 10 GB of storage, and the VMs have 4 ARM cores and 24 GB of
  RAM in total. Cloudflare's free plan limits a request body to 100 MB (file transfers go
  straight to R2, so this rarely matters).

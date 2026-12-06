# Hosting CognitiveWork: self-managed and free

Every data service runs in our own stack (MongoDB, Redis with Sentinel, RustFS), one compose
project per environment ([ADR 0006](adr/0006-self-managed-first-managed-past-volume-triggers.md)).
Cloudflare provides the free edge, and Oracle Cloud Always Free VMs provide the hosts
([ADR 0005](adr/0005-free-hosting-cloudflare-edge-free-vm.md)). How releases reach it:
[releasing.md](releasing.md).

```text
 Desktop / iOS / Android / browser
        │ https (Cloudflare TLS, WAF, DDoS)
        ▼
 Cloudflare ── Tunnel cw-sit ──┐   Tunnel cw-uat ──┐            Tunnel cw-prod ──┐
   sit-api/-runtime/-files     │   uat-…           │            api/runtime/files│
   ssh-nonprod (Access) ───┐   │                   │   ssh-prod (Access) ──┐     │
                           ▼   ▼                   ▼                       ▼     ▼
              VM "nonprod" (Oracle Always Free)              VM "prod" (Oracle Always Free)
              /opt/cognitivework/sit  → compose cw-sit        /opt/cognitivework/prod → cw-prod
              /opt/cognitivework/uat  → compose cw-uat
   each stack: backend · runtime · mongo · redis + sentinel · rustfs (files, Skills, Journal) · cloudflared
                         │ nightly backups only
                         ▼
               Cloudflare R2 (any S3-compatible bucket off the host)
```

| Environment | API                             | Runtime (pair as `wss://…/acp`) | Files                     | Host    |
| ----------- | ------------------------------- | ------------------------------- | ------------------------- | ------- |
| SIT         | https://sit-api.cognitivexr.app | sit-runtime.cognitivexr.app     | sit-files.cognitivexr.app | nonprod |
| UAT         | https://uat-api.cognitivexr.app | uat-runtime.cognitivexr.app     | uat-files.cognitivexr.app | nonprod |
| Prod        | https://api.cognitivexr.app     | runtime.cognitivexr.app         | files.cognitivexr.app     | prod    |

No VM has an open inbound port. The apps are reached through each environment's Tunnel, and
SSH goes through `ssh-<group>.cognitivexr.app`, which Cloudflare Access opens only to GitHub
Actions' service token (and to you, if you add yourself).

## 1. Try it on your computer first

The same compose file, on one machine, with no Cloudflare or Oracle account:

```bash
cw/deploy/local.sh up
```

```bash
cw/deploy/local.sh bootstrap you@example.com
```

`up` builds the backend from your checkout (or `--version cw-vX.Y.Z` pulls a release),
generates secrets into `cw/deploy/.local/local.env` and prints the addresses:

- **API:** `http://localhost:3100`. On the desktop sign-in screen choose **Change** (or
  **Self-hosted? Set API endpoint**), then sign in with the email and the code `bootstrap`
  printed. Later codes appear in `cw/deploy/local.sh logs backend` as `auth.email_otp.dev_code`.
- **Runtime console:** `http://localhost:18190`. Its password is `CW_RUNTIME_AUTH_KEY` from
  `local.env`. Under **Agent URL Nuphos connects to**, enter `ws://runtime:8080/acp`, then
  select **Connect to Nuphos** and confirm in the app. Sign the runtime in to Claude or Codex
  from the same page.
- `cw/deploy/local.sh down` stops it and keeps the data; `reset` deletes the data.

It needs about 2 GB of memory for Docker and a few GB of disk for images.

## 2. Put it on servers

You need a Cloudflare account with `cognitivexr.app` active, an Oracle Cloud account, `gh`
signed in to this repository, and `cloudflared` installed locally (`brew install cloudflared`).
Run the wizard once per host group. It opens each page, says what to click, captures what you
copy, uploads each environment's `.env` to its host and sets the GitHub secrets and variables
CW Deploy needs:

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

### First sign-in on a server

Until Resend is set up, sign-in codes come from the backend itself. On the host, as `deploy`:

```bash
cd /opt/cognitivework/sit && CW_VERSION=$(cat deployed-version) docker compose --env-file .env exec backend nuphos-admin bootstrap --email you@example.com --team CognitiveWork
```

It prints the team id and a sign-in code valid for 10 minutes. Put the `ATLAS_ADMIN_TEAM_ID`
it prints into the host's `.env` as `CW_ADMIN_TEAM_ID` to turn on `/admin`. Pair the runtime as
in section 1, with `wss://<runtime host>/acp` as its agent URL.

## 3. Operate it

| Task                                  | How                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Deploy, promote, roll back            | Actions → CW Deploy ([releasing.md](releasing.md))                                                                 |
| See what runs                         | `cat /opt/cognitivework/<env>/deployed-version`, or the repository's Deployments page                              |
| Logs                                  | `cd /opt/cognitivework/<env> && CW_VERSION=$(cat deployed-version) docker compose --env-file .env logs -f backend` |
| Change a setting                      | edit `/opt/cognitivework/<env>/.env` (and your local copy), then redeploy the current version                      |
| Backups                               | nightly at 03:17 UTC to `cognitivework-backups/<env>/{mongo,storage}/`, kept 30 days; log in `backup.log`          |
| Move a component to a managed service | when its trigger in ADR 0006 fires: set its variables in `.env` (see `env.example`), redeploy                      |

### Restore from a backup

Rehearse this monthly on SIT. With the stack running, `CW_VERSION` exported as above and
the `.env` values loaded (`set -a; . ./.env; set +a`):

```bash
docker run --rm -e AWS_ACCESS_KEY_ID=$BACKUP_S3_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY=$BACKUP_S3_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION=auto amazon/aws-cli:2.43.3 s3 cp s3://$BACKUP_S3_BUCKET/<env>/mongo/<stamp>.archive.gz - --endpoint-url $BACKUP_S3_ENDPOINT | docker compose --env-file .env exec -T mongo mongorestore --archive --gzip --drop
```

The storage volume (files, Skills, Journal) restores the same way, from
`<env>/storage/<stamp>.tar.gz` into the `cw-<env>_rustfs-data` volume, with `rustfs` stopped.

## Limits of the free setup, and the way out

- **One VM per group, no failover.** A VM reboot is downtime. That's fine for SIT, UAT and design
  partners. The triggers in ADR 0006 say when Prod moves to paid redundant hosting. The same images,
  compose file and Tunnels run unchanged on a Hetzner VM, and Kubernetes uses upstream's Helm chart.
- **Oracle may reclaim idle Always Free VMs**, and ARM capacity varies. Backups limit any loss
  to one day, and the wizard can rebuild a host in about 30 minutes.
- **Free tier ceilings:** the VMs have 4 ARM cores and 24 GB of RAM in total, and their boot
  volumes 200 GB in total. Cloudflare's free plan limits a request body to 100 MB, which also
  applies to file uploads through the Tunnel. Past that, move files to R2 (ADR 0006).

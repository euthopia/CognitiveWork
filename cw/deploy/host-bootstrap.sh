#!/usr/bin/env bash
# Prepares a fresh Ubuntu 24.04 host (Oracle Cloud Always Free Ampere or any Linux VM) to
# run CognitiveWork environments. Run once, as a sudo-capable user; the setup wizard does it:
#
#   ssh ubuntu@<host> 'sudo bash -s -- "<deploy public key>" "<environments>"' < cw/deploy/host-bootstrap.sh
#
# Arguments: the deploy user's public SSH key, and the environments this host serves
# (e.g. "sit uat" or "prod"). Safe to re-run.
set -euo pipefail

deploy_key=${1:?deploy public key}
environments=${2:?environments, e.g. "sit uat"}

export DEBIAN_FRONTEND=noninteractive

echo "== Packages and automatic security updates"
apt-get update -qq
apt-get install -y -qq ca-certificates curl unattended-upgrades >/dev/null
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "== Docker Engine and the Compose plugin (Docker's apt repository)"
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  # shellcheck disable=SC1091 # the OS release file
  codename=$(. /etc/os-release && echo "$VERSION_CODENAME")
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $codename stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin >/dev/null
fi
systemctl enable --now docker

echo "== Log rotation for containers"
cat > /etc/docker/daemon.json <<'EOF'
{ "log-driver": "json-file", "log-opts": { "max-size": "20m", "max-file": "5" } }
EOF
systemctl restart docker

echo "== The deploy user (key-only, may run docker, nothing else)"
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
printf '%s\n' "$deploy_key" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

echo "== SSH: keys only"
cat > /etc/ssh/sshd_config.d/60-cognitivework.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
systemctl reload ssh || systemctl reload sshd

echo "== Environment directories"
for env in $environments; do
  install -d -m 750 -o deploy -g deploy "/opt/cognitivework/$env"
done

echo "Host ready for: $environments"

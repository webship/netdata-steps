#!/usr/bin/env bash
# Builds the site the suite runs against, in a DDEV project of type php (nginx-fpm, no database container):
#
#   https://<project>.ddev.site   the monitoring agent (its official image at a pinned release): its console page at
#                                 /, its local dashboard (the copy the agent ships) at /v3/, and its API at /api/,
#                                 through the web container's nginx (site/ddev/nginx-site.conf)
#
# The agent monitors its own container only: none of the host's /proc, /sys or Docker socket is mounted
# (site/ddev/docker-compose.netdata.yaml). It is never claimed, so it never connects to a cloud service, and its
# anonymous statistics are off. It is its own registry: a browser that opens it announces it to the agent itself,
# not to the public registry. Each container is capped at MEMORY_LIMIT.
#
# What the build gives the agent (the suite reads these and never changes them; site/netdata/):
#   the node name webship-node; the host labels environment=test and role=webship-test; three alerts on the system's
#   uptime: webship_test_raised (always raised as a warning), webship_test_critical (always raised as critical) and
#   webship_test_clear (always clear).
#
# Settings (environment variables, all optional):
#   PROJECT_NAME   the DDEV project name                 (default netdatasteps)
#   SITE_DIR       the project folder                    (default a new temporary folder)
#   APP_VERSION    the release of the agent's image      (default 2.13.1)
#   MEMORY_LIMIT   the memory cap of each container      (default 1g)
#   START_LOCK     a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#   COUNTS_ONLY    1: build nothing; print what the agent holds that a suite could change (its node, its claim, the
#                  test alerts and their states, the host labels), to compare runs
#
# The agent has no accounts: its dashboard is opened without signing in ("Skip and use the dashboard anonymously").
# No account of any vendor service is used.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-netdatasteps}"
APP_VERSION="${APP_VERSION:-2.13.1}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
SITE_URL="https://${PROJECT_NAME}.ddev.site"

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command in the web container, with stdin closed (an open stdin pipe keeps some tools waiting).
in_web() { ddev exec "$1" < /dev/null; }

# A call to the agent's API from the web container (the agent is not published on the host).
api() { in_web "curl -fsS --max-time 30 'http://netdata:19999/api${1}'"; }

json() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }

wait_for_agent() {
  local i
  for i in $(seq 1 90); do
    if in_web 'curl -fsS -o /dev/null --max-time 5 http://netdata:19999/api/v1/info' > /dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "The agent did not answer at http://netdata:19999 in the project; the last lines of its log:" >&2
  ddev logs -s netdata --tail 40 < /dev/null >&2 || true
  return 1
}

# The test alerts are evaluated every 10 seconds: wait until the agent has given both their state.
wait_for_alerts() {
  local i
  for i in $(seq 1 60); do
    if api '/v1/alarms?all' | json 'import sys; a=d["alarms"]; sys.exit(0 if a.get("system.uptime.webship_test_raised",{}).get("status")=="WARNING" and a.get("system.uptime.webship_test_critical",{}).get("status")=="CRITICAL" and a.get("system.uptime.webship_test_clear",{}).get("status")=="CLEAR" else 1)' 2> /dev/null; then return 0; fi
    sleep 2
  done
  echo "The agent did not raise the test alerts webship_test_raised and webship_test_critical, or did not clear webship_test_clear." >&2
  return 1
}

# What the agent holds that a suite could change, one line each, to compare runs (a run must leave it as it found it).
counts() {
  api /v1/info | json '
print("node: %s" % d["mirrored_hosts"][0])
print("claimed: %s" % d.get("agent-claimed"))
labels = d.get("host_labels", {})
print("labels: environment=%s role=%s" % (labels.get("environment"), labels.get("role")))'
  api '/v1/alarms?all' | json '
a = d["alarms"]
print("test alerts: " + " ".join(sorted("%s=%s" % (v["name"], v["status"]) for v in a.values() if v["name"].startswith("webship_"))))'
}

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  [ -f .ddev/config.yaml ] || { echo "SITE_DIR=${SITE_DIR} holds no site: give SITE_DIR the folder of the built site." >&2; exit 1; }
  counts
  exit 0
fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j < /dev/null > /dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j < /dev/null 2> /dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

mkdir -p public
cat > public/index.html <<'HTML'
<!doctype html><title>Served by the monitoring agent</title><p>Every request of this project goes to the monitoring agent.</p>
HTML
ddev config --project-type=php --docroot=public --project-name="$PROJECT_NAME" --nodejs-version=24 \
  --webserver-type=nginx-fpm --omit-containers=db < /dev/null
mkdir -p .ddev/nginx_full .ddev/netdata/health.d
cp "$REPO_DIR/site/ddev/nginx-site.conf" .ddev/nginx_full/nginx-site.conf
sed -e "s#@APP_IMAGE@#netdata/netdata:v${APP_VERSION}#" -e "s#@MEMORY_LIMIT@#${MEMORY_LIMIT}#g" \
  "$REPO_DIR/site/ddev/docker-compose.netdata.yaml" > .ddev/docker-compose.netdata.yaml
sed -e "s#@SITE_URL@#${SITE_URL}#" "$REPO_DIR/site/netdata/netdata.conf" > .ddev/netdata/netdata.conf
cp "$REPO_DIR/site/netdata/health.d/webship.conf" .ddev/netdata/health.d/webship.conf
cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the web container of this project (nginx in front of the agent).
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
YAML

if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi
wait_for_agent
wait_for_alerts

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
VERSION="$(api /v1/info | json 'print(d.get("version","unknown"))' 2> /dev/null || echo unknown)"
echo "Built the monitoring agent ${VERSION} (node webship-node, not claimed) at ${SITE_URL}"
counts

<p align="center"><img src="https://raw.githubusercontent.com/webship/netdata-steps/2.0.x/assets/logo.svg" alt="Netdata logo" width="120"></p>

# netdata-steps

[![Test](https://github.com/webship/netdata-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/netdata-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/netdata-steps) · [GitHub](https://github.com/webship/netdata-steps) · [Issues](https://github.com/webship/netdata-steps/issues) · [Changelog](https://github.com/webship/netdata-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing the local dashboard of the monitoring agent Netdata (2.13), with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what a person reads on an agent's own dashboard:

- **the console page** at the agent's address: the node it names, its tabs, and the way into the dashboard without
  signing in;
- **the frame of the dashboard**: the main menu and its counters of raised alerts, live or paused, the time range, the
  tree of metric sections;
- **charts**: jumping to one by its context (`system.cpu`), its title, the dimensions and last values of its legend,
  the alerts raised on it;
- **lists**: the nodes (rows read by column header) and the raised alerts, and an alert's own page with its state;
- **the agent's own API**: its node, whether it is claimed, its host labels, its charts and their data, the state of
  its alerts.

Each step waits for what a person waits for (the menu drawn, a chart's card after a jump, the counter of a list, a
value read again until it holds). No step waits on the clock.

No step phrase names the system: a scenario reads `When I jump to the chart "system.uptime"` and
`Then the alert "webship_test_raised" should be raised as "warning"`.

The agent is under GPL-3.0; the dashboard it ships is under its vendor's own UI licence (NCUL1), which allows its use
with the agent: the pack only drives it in a browser and holds none of its code. Only the agent's local dashboard is
tested: no sign-in to the vendor's cloud service, and no claiming. By default (`worldParameters.monitoring.offline`)
the browser of a scenario reaches the agent's own address only, so the dashboard under test is the one the agent
ships and nothing of a run leaves the machine.

CI builds the pack's test site with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on
every push and pull request (Node.js 24 and 26), checks after each run that the agent holds what it held before, then
runs the assertions that must fail. See [The test site](#the-test-site) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Opening the dashboard first

The agent has no accounts, so a scenario starts by opening a page, not by signing in:

| Step | What it does |
| --- | --- |
| `Given I am on the dashboard` / `When I open the dashboard` | Opens the dashboard the agent ships (`/v3/` of `launchUrl`) and waits until its main menu is drawn |
| `Given I am on the agent console` | Opens the agent's console page (its address), which offers the dashboard |
| `When I skip the sign-in` | "Skip and use the dashboard anonymously.", then waits for the dashboard |
| `When I open "Alerts" from the menu` | A page of the main menu ("Nodes", "Metrics", "Alerts", "Events") |

```gherkin
Scenario: Into the dashboard without signing in
  Given I am on the agent console
  When I skip the sign-in
  Then the menu should offer "Metrics"
  And the dashboard should be live
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The site runs in one
DDEV project of two containers (nginx and the agent), each capped at 1 GB; about 300 MB in use.

**1. The site.** Either way makes the same site: the agent 2.13.1 with the node name `webship-node`, its host labels
and its three test alerts (see [The test site](#the-test-site)).

The pack's own build script (the one CI runs) makes it in a DDEV project:

```bash
git clone https://github.com/webship/netdata-steps.git
SITE_DIR="$PWD/netdata-site" netdata-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://netdatasteps.ddev.site`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
agent builds the same site in a sites folder and wires this pack into the testing setup of the site. A new workspace
has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-netdata --with-needs
bash core/scripts/plugins.sh --activate netdata --with-needs
bash core/scripts/plugins.sh --install netdata
bash dev/cmd-netdata-project.sh netdatasite --install
bash dev/cmd-tools-testing.sh netdatasite --run
```

That site answers at `https://netdatasite.ddev.site`. Neither way has accounts.

**2. A test project.**

```bash
mkdir monitoring-tests && cd monitoring-tests
npm init -y
npm install --save-dev webship-js @webship-js/netdata-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/netdata-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://netdatasteps.ddev.site',
  // With monitoring.offline the browser refuses every request to another host, so the dashboard logs "Failed to load
  // resource" and "Failed to fetch" for the vendor's cloud service, its public registry and analytics; the agent
  // answers 404 for a favicon and a few files of the cloud's own pages.
  javascript: { mode: 'warn', levels: ['error'], ignore: 'Failed to load resource|Failed to fetch|NetworkError|ERR_BLOCKED_BY_CLIENT|status of 404' },
  // The waits of the pack's steps, in milliseconds: an element about to be used, what a step waits to see after an
  // action, a page to load. WEBSHIP_WAIT_LOOKUP, WEBSHIP_WAIT_STEP and WEBSHIP_WAIT_PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // The node whose room the dashboard's addresses name (MONITORING_NODE wins), the path of the dashboard the agent
  // ships, and whether the browser may reach other hosts than the agent's (offline: true keeps it on the agent;
  // allowHosts lets a few more through).
  monitoring: { node: 'webship-node', dashboard: '/v3/', offline: true, allowHosts: [] },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/netdata-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
@alerts
Feature: The raised alerts
  Scenario: The test alerts and their states
    Given I am on the dashboard
    When I open "Alerts" from the menu
    Then the alert "webship_test_raised" should be raised as "warning"
    And the alert "webship_test_clear" should not be raised
    When I open the alert "webship_test_raised"
    Then the alert page should show the state "warning"
```

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://netdatasteps.ddev.site npx cucumber-js
LAUNCH_URL=https://netdatasite.ddev.site npx cucumber-js       # the Workspace's site
npx cucumber-js tests/features/charts.feature                  # one feature
CUCUMBER_TAGS=@alerts npx cucumber-js                          # one tag
```

For an agent the site did not build, set `MONITORING_NODE` to its node name and leave out the features that read the
three test alerts and host labels.

## Install

```bash
npm install --save-dev webship-js @webship-js/netdata-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

The pack shares no phrase with webship-js, and loads beside the visual comparison pack (`@webship-js/diffy-steps`).
Packs for other systems use some of the same words (`I am on the dashboard`, `I open the dashboard`, `the menu should
offer "…"`, `I open the "…" section`, `the time range should be "…"`, `I open the alert "…"`): a project that tests
two systems loads each pack in a profile of its own.

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-netdata`](https://github.com/webship/workspace-netdata) plugin builds the site and wires this
pack into its tests: see [its Install section](https://github.com/webship/workspace-netdata#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### The console page and the frame

| Step | What it does |
| --- | --- |
| `Then the agent console should show the node "webship-node"` / `should not show` | The node the console names |
| `When I open the "System" tab of the agent console` | "Database", "System", "Modules", "Directories" |
| `Then the menu should offer "Alerts"` / `should not offer` | An item of the main menu |
| `Then the menu should count 1 warning alert` / `… 1 critical alert` / `should not count` | The counters beside "Alerts" |
| `When I pause the live refresh` / `When I resume the live refresh` | The "Live" / "Paused" button of the top bar |
| `Then the dashboard should be live` / `should be paused` / `should not be` | What that button says |
| `When I choose the time range "Last 1 hour"` | The picker of the top bar, a preset, then "Apply" |
| `Then the time range should be "Last 15 min"` / `should not be` | The range the top bar shows ("Last" may be left out) |
| `When I open the "Memory" section` | The tree of metric sections; waits for the section's heading |
| `Then the sections should include "Memory"` / `should not include` | A section the agent has metrics for |

### Charts

| Step | What it does |
| --- | --- |
| `When I jump to the chart "system.uptime"` | The "filter or jump" box above the charts: click, type the context, pick the option that jumps |
| `Then the chart "System Uptime" should be shown` / `should not be shown` | A chart's card, by title or context |
| `Then the chart "system.cpu" should show the dimension "user"` / `should not show` | A dimension of its legend |
| `Then the chart "system.cpu" should show data` / `should not show data` | A last value in its legend |
| `Then the chart "System Uptime" should show the raised alert "webship_test_raised"` / `should not show` | The alerts button at the top of its card |

The dashboard draws only the charts near the view: a step about a chart far down the page jumps to it first. For the
same reason `should not be shown` says only that the card is not drawn now, not that the agent lacks the chart: for
that, use `Then the agent should not have the chart "…"`.

### Lists

| Step | What it does |
| --- | --- |
| `Then the node "webship-node" should be listed` / `should not be listed` | A row of the list of nodes (opens "Nodes" when the page is not on it) |
| `Then the node "webship-node" should show "1" in the "Alerts" column` / `should not show` | A cell, by its column header |
| `Then the alert "webship_test_raised" should be raised` / `… raised as "warning"` / `should not be raised` | A row of the list of raised alerts (opens "Alerts" when the page is not on it) |
| `When I open the alert "webship_test_raised"` | The alert's own page, from its name in the list |
| `Then the alert page should show the state "warning"` / `should not show` | The state beside the page's title |

### The agent's own API

| Step | What it does |
| --- | --- |
| `Then the agent should not be claimed` / `should be claimed` | `agent-claimed` of `/api/v1/info` |
| `Then the agent should report the node "webship-node"` / `should not report` | The nodes the agent reports |
| `Then the agent should have the host label "role" set to "webship-test"` / `should not have` | Its host labels |
| `Then the agent should have the chart "system.uptime"` / `should not have` | `/api/v1/charts` |
| `Then the agent should have data for the chart "system.cpu"` / `should not have data` | Values for the last minute (`/api/v1/data`) |
| `Then the agent should report the alert "webship_test_raised" as "WARNING"` | `CLEAR`, `WARNING`, `CRITICAL` (any letter case) |

webship-js's own steps cover the rest: `Then I should see "…"`, the API steps (`When I send a GET request to …`), and
the screenshot and accessibility steps.

## Rules of a suite

- **The suite only reads the agent.** What a scenario changes (the time range, the live refresh) lives in the
  browser and goes with it.
- **The test settings of the build are read, never changed**: the node name, the host labels and the three alerts.

## What the dashboard does that a suite meets

- At its address the agent shows its console page and a sign-in panel; "Skip and use the dashboard anonymously."
  opens the dashboard. With the cloud service reachable, the browser loads the vendor's newest dashboard from that
  service instead of the copy the agent ships; `monitoring.offline` keeps the browser on the agent, and
  `I am on the dashboard` opens the agent's copy (`/v3/`) directly.
- The list of raised alerts shows an alert's name with spaces for its underscores ("webship test raised"); the steps
  read either spelling.
- The box that filters or jumps to a chart is covered by its own words at rest ("No filters · filter or jump…"): the
  jump step clicks them first, as a person does.
- The list of nodes shows the counts of raised alerts as two badges (critical, then warning): a node with one of each
  reads "1 1" in the "Alerts" column.
- Logs, Live (processes) and the other functions of a node are shown to claimed agents and signed-in users only: the
  pages say "Connect this agent to use this function". The pack leaves them out.
- The agent in a container sees its own processes and the totals the kernel does not separate per container (CPU,
  memory, disks), as its `/proc` shows them.

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `php` (nginx, no database container), Node.js 24, with one more service
([`site/ddev/docker-compose.netdata.yaml`](site/ddev/docker-compose.netdata.yaml)), each container capped at 1 GB:

1. `netdata`: the agent from its official image (`netdata/netdata:v2.13.1`), host name `webship-node`, its database in
   volumes of the project. None of the host's `/proc`, `/sys` or Docker socket is mounted: it monitors its own
   container. No claim token is given, so it never connects to a cloud service; `DO_NOT_TRACK=1` turns its anonymous
   statistics off. nginx ([`site/ddev/nginx-site.conf`](site/ddev/nginx-site.conf)) sends the project's address to it;
2. its settings ([`site/netdata/netdata.conf`](site/netdata/netdata.conf)): the node name, the host labels
   `environment=test` and `role=webship-test`, and the agent as its own registry (a browser announces the agent to it,
   not to the public registry);
3. three alerts on the system's uptime ([`site/netdata/health.d/webship.conf`](site/netdata/health.d/webship.conf)),
   whose state never changes: `webship_test_raised` (always a warning), `webship_test_critical` (always critical) and
   `webship_test_clear` (always clear).

Settings: `PROJECT_NAME`, `SITE_DIR`, `APP_VERSION`, `MEMORY_LIMIT`, `START_LOCK`; `COUNTS_ONLY=1` prints what the
agent holds that a run could change (node, claim, host labels, test alerts).

The agent has no end-to-end suite of its dashboard to learn from (the dashboard is built elsewhere and shipped as a
bundle); the steps come from the dashboard as it is, explored in a browser.

## Not covered

- Anything of the cloud service: signing in, claiming, spaces and rooms of an account, custom dashboards, silencing
  rules, notifications; the functions of a claimed agent (logs, processes, network connections); anomalies and the AI
  pages; streaming between parents and children; the agent's settings pages; other languages than English.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: Netdata, from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand colour the set
lists (#00AB44).

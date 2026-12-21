# Changelog

## 2.0.0 (2026-12-21)

- First release: step definitions for the local dashboard of the monitoring agent Netdata (2.13): the agent's console
  page (the node it names, its tabs, into the dashboard without signing in); the dashboard the agent ships, opened
  directly; the main menu and its counters of raised alerts; live or paused; the time range; the tree of metric
  sections; jumping to a chart by its context and what its card shows (title, the dimensions and last values of its
  legend, the alerts raised on it); the list of nodes (cells by column header); the list of raised alerts and an
  alert's own page; and the agent's own API (node, claim, host labels, charts, data, alert states). The browser of a
  scenario reaches the agent's own address only (`worldParameters.monitoring.offline`). Proven on the agent v2.13.1
  in a container of its own (no host /proc, /sys or Docker socket, never claimed), on Node.js 24 and 26, with
  webship-js 2.0.22.

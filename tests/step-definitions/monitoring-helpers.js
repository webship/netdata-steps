/**
 * @file The helpers of the monitoring dashboard steps: no step is defined here.
 *
 * Every wait takes its length from webship-js's waitBudget (worldParameters.timeouts, or the WEBSHIP_WAIT_* variables);
 * every press, pick and type goes through webship-js's own helpers (clickLocator, chooseOption, ifShown); every
 * failure goes through failure(), so it says what was looked for, what is there, the page and the next step to try.
 *
 * The dashboard names its parts for a person: the main menu ("Main"), the tree of metric sections ("Metrics
 * sections"), the box that filters or jumps to a chart, the buttons of the top bar (live or paused, the time range),
 * the headings of its charts. Its tables are grids of plain elements with test ids, read with webship-js's readRows.
 * The few hooks of tests/selectors/monitoring.json (named selectors a project may set to its own) only say which part
 * of the page a step is in.
 *
 * The agent is opened without signing in. With worldParameters.monitoring.offline (the default), the browser of a
 * scenario reaches the site of launchUrl only: every request to another host (the vendor's cloud service, its public
 * registry, analytics) is refused before it leaves, so the dashboard the agent ships is the one under test and nothing
 * of a run is sent anywhere.
 */
const path = require('path');
const fs = require('fs');
const {
  waitBudget, eventually, clickLocator, chooseOption, readRows, oneVisible, failure, isTimeout, excerpt, gotoUrl,
  resolveUrl, ifShown, sendRequest, onNewPage,
} = require('webship-js/tests/step-definitions/webship');

/** The selector preset of this pack: names a project may set to its own selectors in worldParameters.selectors.css. */
const PRESET_FILE = path.join(__dirname, '..', 'selectors', 'monitoring.json');
const PRESET = JSON.parse(fs.readFileSync(PRESET_FILE, 'utf8'));

/**
 * A named selector of the registry, or the preset's.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - A name of tests/selectors/monitoring.json, such as "chart".
 * @returns {string}
 */
function sel(world, name) {
  const css = world && world.__selectorsCss && world.__selectorsCss[name];
  return (typeof css === 'string' && css.trim()) ? css : PRESET.css[name];
}

/** The settings of this pack (worldParameters.monitoring). */
function settings(world) {
  return (world && world.parameters && world.parameters.monitoring) || {};
}

/** The path of the dashboard the agent ships, under launchUrl (worldParameters.monitoring.dashboard, default /v3/). */
function dashboardPath(world) {
  return settings(world).dashboard || '/v3/';
}

/** The host names the browser may reach: launchUrl's, and those of worldParameters.monitoring.allowHosts. */
function allowedHosts(world) {
  const own = new URL(world.parameters.launchUrl).hostname;
  return [own, ...(settings(world).allowHosts || [])];
}

// Keep the browser on the site under test (worldParameters.monitoring.offline, default on): a request to any other
// host is refused before it leaves. Set on every page the World opens, before a step uses it.
onNewPage(async (world, page) => {
  if (settings(world).offline === false || !world.parameters || !world.parameters.launchUrl) return;
  const hosts = allowedHosts(world);
  await page.route((url) => !hosts.includes(url.hostname), (route) => route.abort('blockedbyclient'));
});

/** Escapes a text for a regular expression. */
function escape(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A regular expression that matches a whole text, white space collapsed. */
function wholeText(text) {
  return new RegExp(`^\\s*${escape(String(text).trim()).replace(/\s+/g, '\\s+')}\\s*$`);
}

/** Collapses white space. */
function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/** Quotes a list of texts for a message: "a", "b", "c". */
function quoted(list) {
  return list.length ? list.map((t) => `"${excerpt(t, 80)}"`).join(', ') : 'none';
}

/** The texts of the visible matches of a locator, white space collapsed, each once. */
async function visibleTexts(locator) {
  const texts = await locator.evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean));
  return [...new Set(texts)];
}

/** The headings of the page, for a message. */
async function headings(world) {
  return `the headings ${quoted(await visibleTexts(world.page.getByRole('heading')))}`;
}

/**
 * Waits for a locator to show, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must show.
 * @param {object} miss - { message, found (a function returning the text), hint }.
 * @param {string} [kind] - The wait length: 'lookup' (default), 'step' or 'page'.
 */
async function shown(world, locator, miss, kind = 'lookup') {
  try {
    await locator.first().waitFor({ state: 'visible', timeout: waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint,
    });
  }
}

/**
 * Waits for a locator to be gone (detached or hidden), or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must go.
 * @param {object} miss - { message, found, hint }.
 * @param {string} [kind] - The wait length: 'step' (default).
 */
async function gone(world, locator, miss, kind = 'step') {
  try {
    await locator.first().waitFor({ state: 'hidden', timeout: waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint,
    });
  }
}

// ---------------------------------------------------------------------------
// The console page and the dashboard
// ---------------------------------------------------------------------------

/** The link of the console page that opens the dashboard without signing in. */
function skipLink(world) {
  return world.page.getByRole('link', { name: 'Skip and use the dashboard anonymously.', exact: true });
}

/**
 * Opens the agent's own console page (the start page of the agent: the node, its database and the sign-in panel) and
 * waits until it offers the dashboard.
 *
 * @param {object} world - The cucumber World.
 */
async function openConsole(world) {
  await gotoUrl(world.page, resolveUrl(world.parameters.launchUrl, '/'));
  await shown(world, skipLink(world), {
    message: 'The page is not the agent\'s console page: it offers no way into the dashboard.',
    found: async () => headings(world),
    hint: 'check launchUrl: it is the address of the agent (its port 19999, or the site in front of it).',
  }, 'page');
}

/** The main menu of the dashboard (Nodes, Metrics, Alerts, ...). */
function mainMenu(world) {
  return world.page.getByRole('navigation', { name: 'Main', exact: true });
}

/** The dashboard is drawn: its main menu shows. */
async function dashboardShown(world) {
  await shown(world, mainMenu(world), {
    message: 'The dashboard did not open: the page shows no main menu.',
    found: async () => headings(world),
    hint: 'open it first: Given I am on the dashboard',
  }, 'page');
}

/**
 * Opens the dashboard the agent ships (launchUrl + worldParameters.monitoring.dashboard) and waits until it is drawn.
 *
 * @param {object} world - The cucumber World.
 * @param {string} [route] - A page of the dashboard under the node's room, such as "alerts" or "nodes".
 */
async function openDashboard(world, route) {
  const base = dashboardPath(world).replace(/\/*$/, '/');
  await gotoUrl(world.page, resolveUrl(world.parameters.launchUrl, route ? `${base}spaces/${nodeName(world)}/rooms/local/${route}` : base));
  await dashboardShown(world);
  await world.smartSettle();
}

/** Opens the dashboard when the page is not on it. */
async function ensureDashboard(world) {
  if (await mainMenu(world).filter({ visible: true }).count()) return;
  await openDashboard(world);
}

/** The node the suite reads (worldParameters.monitoring.node, default webship-node). */
function nodeName(world) {
  return settings(world).node || 'webship-node';
}

/** The items of the main menu, by name: the item whose own text reads so, whole. */
function menuItem(world, name) {
  return mainMenu(world).getByRole('treeitem').filter({ has: world.page.getByText(name, { exact: true }) });
}

/** The names of the main menu's items, as a person reads them. */
async function menuNames(world) {
  const names = await mainMenu(world).getByRole('treeitem').evaluateAll((items) => items
    .filter((i) => i.getClientRects().length)
    .map((i) => (i.innerText || '').split('\n')[0].trim())
    .filter(Boolean));
  return [...new Set(names)];
}

/** The tree of metric sections beside the charts. */
function sectionsTree(world) {
  return world.page.getByRole('tree', { name: 'Metrics sections', exact: true });
}

/** The names of the metric sections the tree shows. */
async function sectionNames(world) {
  return visibleTexts(sectionsTree(world).getByRole('treeitem'));
}

/** The button of the top bar that says whether the dashboard refreshes by itself ("Live") or not ("Paused"). */
function liveButton(world) {
  return world.page.getByRole('banner').getByRole('button', { name: /^(Live|Paused|Playing|Force play)\b/ });
}

/** What the live button says: "Live", "Paused" ... (the first words of its label). */
async function liveState(world) {
  const label = await liveButton(world).first().getAttribute('aria-label');
  return clean(String(label || '').split(',')[0]);
}

/** The button of the top bar that shows the time range ("Last 15 min, Dec 21, 17:18:24 to now"). */
function timeButton(world) {
  return world.page.getByRole('banner').getByRole('button', { name: /^[^,]+, .+ to .+$/ });
}

/** The time range the top bar shows, as its button names it first ("Last 15 min", "1 hour"). */
async function timeRange(world) {
  const label = await timeButton(world).first().getAttribute('aria-label');
  return clean(String(label || '').split(',')[0]);
}

/** Two names of a time range are the same one: "Last 1 hour" and "1 hour". */
function sameRange(a, b) {
  const norm = (t) => clean(t).toLowerCase().replace(/^last\s+/, '');
  return norm(a) === norm(b);
}

// ---------------------------------------------------------------------------
// Charts
// ---------------------------------------------------------------------------

/**
 * The card of a chart, by its title ("Total CPU utilization") or its context ("system.cpu"), the way the card shows
 * both at its top.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The chart's title or context.
 * @returns {import('playwright').Locator}
 */
function chartCard(world, name) {
  const page = world.page;
  return page.locator(sel(world, 'chart')).filter({
    has: page.getByRole('heading', { level: 3, name, exact: true }).or(page.getByText(name, { exact: true })),
  });
}

/** The titles of the charts the page has drawn (the dashboard draws the charts near the view only). */
async function chartTitles(world) {
  return visibleTexts(world.page.locator(sel(world, 'chart')).getByRole('heading', { level: 3 }));
}

/**
 * The chart card named so, once the page shows it.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The chart's title or context.
 * @returns {Promise<import('playwright').Locator>}
 */
async function chartShown(world, name) {
  const card = chartCard(world, name);
  await shown(world, card, {
    message: `The page shows no chart "${name}".`,
    found: async () => `the charts ${quoted(await chartTitles(world))}`,
    hint: `the dashboard draws only the charts near the view; jump to it first: When I jump to the chart "${name}"`,
  }, 'step');
  return card.first();
}

/** The rows of a chart's legend: [{ name, last }], as its table shows them. */
async function legendRows(card) {
  const rows = await readRows(card.getByRole('table').first());
  return rows.map((r) => ({ name: clean(r.cells.Name || r.values[0]), last: clean(r.cells.Last || r.values[1]) }));
}

/** The alerts a chart's card says are raised on it: the label of its alerts button ("1 warning, name, open alerts"). */
async function chartAlerts(card) {
  const labels = await card.getByRole('button', { name: /open alerts$/ }).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || ''));
  return labels.join(' | ');
}

// ---------------------------------------------------------------------------
// Tables (the nodes, the alerts)
// ---------------------------------------------------------------------------

/** The table of the page. */
function table(world) {
  return world.page.locator(sel(world, 'table'));
}

/**
 * The columns of the table, in order: [{ id, name }]. Each header holds a resize handle named after its column's id;
 * the header's name is the first line of the text of the nearest element around the handle that has one. A group
 * header ("Metrics" over "CPU", "Memory") is listed too; it has no cells, so no row reads it.
 */
async function columns(world) {
  return table(world).first().locator(sel(world, 'column resize handle')).evaluateAll((handles) => handles.map((handle) => {
    const id = handle.getAttribute('data-testid').replace(/^netdata-table-header-resize-handler-/, '');
    let header = handle.parentElement;
    while (header && !(header.innerText || '').trim()) header = header.parentElement;
    const name = header ? header.innerText.split('\n')[0].replace(/\s+/g, ' ').trim() : '';
    return { id, name };
  }).filter((c) => c.id && c.name));
}

/**
 * The rows of the table as a person reads them: one object per row, its cells keyed by the column headers.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<Array<{cells: object, text: string}>>}
 */
async function tableRows(world) {
  const [cols, rows] = await Promise.all([
    columns(world),
    readRows(table(world).first(), { by: 'testid', row: sel(world, 'table row') }),
  ]);
  return rows.map((r) => {
    const cells = {};
    for (const c of cols) {
      const value = r.cells[`netdata-table-cell-${c.id}`];
      if (value !== undefined) cells[c.name] = clean(value);
    }
    return { cells, text: clean(r.text) };
  });
}

/** Waits for the table of the page to show at least one row (a table loads after the page). */
async function tableShown(world, what) {
  await shown(world, table(world).locator(sel(world, 'table row')), {
    message: `The page shows no ${what}.`,
    found: async () => headings(world),
    hint: what === 'list of nodes' ? 'open it first: When I open "Nodes" from the menu' : 'open it first: When I open "Alerts" from the menu',
  }, 'page');
}

/** An alert's name as the alerts list shows it: its configured name with spaces for the underscores. */
function alertLabel(name) {
  return clean(String(name).replace(/_/g, ' ')).toLowerCase();
}

/** A regular expression that matches an alert's name whole, with underscores or spaces between its words. */
function alertPattern(name) {
  const words = alertLabel(name).split(' ').filter(Boolean).map(escape);
  return new RegExp(`^\\s*${words.join('[\\s_]+')}\\s*$`, 'i');
}

/** The rows of the alerts list: [{ name, state, context, node }]. */
async function alertRows(world) {
  return (await tableRows(world)).map((r) => ({
    name: r.cells.Alert || '',
    state: (r.cells.Status || '').toLowerCase(),
    context: r.cells.Context || '',
    node: r.cells.Node || '',
  }));
}

/** The alerts list's rows, for a message. */
function describeAlerts(rows) {
  return rows.length ? `the raised alerts ${quoted(rows.map((r) => `${r.name} (${r.state})`))}` : 'no raised alert';
}

// ---------------------------------------------------------------------------
// The agent's API
// ---------------------------------------------------------------------------

/**
 * Reads a path of the agent's API (under /api) as JSON.
 *
 * @param {object} world - The cucumber World.
 * @param {string} apiPath - Such as "/v1/info".
 * @returns {Promise<*>}
 */
async function api(world, apiPath) {
  const url = resolveUrl(world.parameters.launchUrl, `/api${apiPath}`);
  const answer = await sendRequest(world, { method: 'GET', url });
  if (answer.status !== 200) {
    throw failure(world.page, `The agent's API answered GET /api${apiPath} with the status ${answer.status}.`, {
      hint: 'check launchUrl: it is the address of the agent (its port 19999, or the site in front of it).',
    });
  }
  return answer.data;
}

/** The alerts the agent's API knows, with their state: { name: { status, chart } }. */
async function apiAlerts(world) {
  const data = await api(world, '/v1/alarms?all');
  const alerts = {};
  for (const a of Object.values((data && data.alarms) || {})) alerts[a.name] = { status: a.status, chart: a.chart };
  return alerts;
}

module.exports = {
  // webship-js
  waitBudget, eventually, clickLocator, chooseOption, readRows, oneVisible, failure, isTimeout, excerpt, gotoUrl,
  resolveUrl, ifShown,
  // this pack
  PRESET, sel, settings, dashboardPath, allowedHosts, escape, wholeText, clean, quoted, visibleTexts, headings, shown,
  gone, skipLink, openConsole, mainMenu, dashboardShown, openDashboard, ensureDashboard, nodeName, menuItem, menuNames,
  sectionsTree, sectionNames, liveButton, liveState, timeButton, timeRange, sameRange, chartCard, chartTitles,
  chartShown, legendRows, chartAlerts, table, columns, tableRows, tableShown, alertLabel, alertPattern, alertRows, describeAlerts, api,
  apiAlerts,
};

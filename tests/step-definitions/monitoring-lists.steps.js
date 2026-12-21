/**
 * @file The lists of the dashboard: the nodes and the raised alerts, read as a person reads them (rows of cells under
 * column headers), and an alert's own page.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./monitoring-helpers');

/** Opens a page of the main menu when the page does not show its list yet. */
async function openList(world, item, route) {
  await h.ensureDashboard(world);
  if (!new RegExp(`/rooms/[^/]+/${route}(?:[/?#]|$)`).test(world.page.url())) {
    await h.clickLocator(world.page, h.menuItem(world, item).first().getByText(item, { exact: true }), item, { world });
  }
  await h.tableShown(world, item === 'Nodes' ? 'list of nodes' : 'list of alerts');
}

/** The rows of the nodes list, by the node's name (the "Server" column). */
async function nodeRows(world) {
  return (await h.tableRows(world)).map((r) => ({ name: r.cells.Server || '', cells: r.cells }));
}

/**
 * The list of nodes ("Nodes" of the menu, opened when the page is not on it) has a row for a node, or does not.
 *
 * Example #1: Then the node "webship-node" should be listed
 * Example #2: Then the node "production" should not be listed
 * Example #3: And the node "webship-node" should be listed
 * Example #4: Then node "webship-node" should be listed
 * Example #5: But the node "staging" should not be listed
 */
Then(/^(?:the )*node "([^"]*)" should( not)* be listed$/, async function (name, not) {
  await openList(this, 'Nodes', 'nodes');
  await h.eventually(this, () => nodeRows(this), (rows) => rows.some((r) => r.name === name) !== !!not, {
    message: not ? `The list of nodes has a row "${name}".` : `The list of nodes has no row "${name}".`,
    found: (rows) => `the nodes ${h.quoted((rows || []).map((r) => r.name))}`,
    hint: 'name a node as the "Server" column shows it; an agent lists itself and the nodes that stream to it.',
  });
});

/**
 * A cell of a node's row in the list of nodes, by its column header as the list shows it ("Alerts", "Address",
 * "Uptime"), shows a text (a part of the cell, letter case included).
 *
 * Example #1: Then the node "webship-node" should show "1" in the "Alerts" column
 * Example #2: Then the node "webship-node" should show "%" in the "CPU" column
 * Example #3: And the node "webship-node" should not show "0" in the "Alerts" column
 * Example #4: Then node "webship-node" should show "." in the "Address" column
 * Example #5: Then the node "webship-node" should show "d" in the "Uptime" column
 */
Then(/^(?:the )*node "([^"]*)" should( not)* show "([^"]*)" in the "([^"]*)" column$/, async function (name, not, text, column) {
  await openList(this, 'Nodes', 'nodes');
  const read = async () => (await nodeRows(this)).find((r) => r.name === name) || null;
  const row = await h.eventually(this, read, (r) => r !== null, {
    message: `The list of nodes has no row "${name}".`,
    found: () => 'no such row',
    hint: 'name a node as the "Server" column shows it.',
  });
  if (!(column in row.cells)) {
    throw h.failure(this.page, `The list of nodes has no column "${column}".`, {
      found: `the columns ${h.quoted(Object.keys(row.cells))}`,
      hint: 'name a column by its header as the list shows it, letter case included.',
    });
  }
  const isThere = (r) => !!r && String(r.cells[column] || '').includes(text);
  await h.eventually(this, read, (r) => isThere(r) !== !!not, {
    message: not ? `The "${column}" cell of the node "${name}" shows "${text}".` : `The "${column}" cell of the node "${name}" does not show "${text}".`,
    found: (r) => `it shows "${r ? r.cells[column] : ''}"`,
    hint: 'a cell is read as the list shows it, units included; the values of the metric columns change every second.',
  });
});

/**
 * The list of raised alerts ("Alerts" of the menu, opened when the page is not on it) has a row for an alert, of any
 * state or of the one given (warning, critical), or has none: an alert that is clear is not listed. The list shows the
 * alert's name with spaces for its underscores; either spelling is read.
 *
 * Example #1: Then the alert "webship_test_raised" should be raised as "warning"
 * Example #2: Then the alert "webship_test_critical" should be raised as "critical"
 * Example #3: And the alert "webship_test_clear" should not be raised
 * Example #4: Then alert "webship test raised" should be raised
 * Example #5: But the alert "webship_test_raised" should not be raised as "critical"
 */
Then(/^(?:the )*alert "([^"]*)" should( not)* be raised(?: as "(warning|critical)")?$/, async function (name, not, state) {
  await openList(this, 'Alerts', 'alerts');
  const wanted = h.alertLabel(name);
  const matches = (rows) => (rows || []).some((r) => h.alertLabel(r.name) === wanted && (!state || r.state === state));
  await h.eventually(this, () => h.alertRows(this), (rows) => matches(rows) !== !!not, {
    message: not ? `The alert "${name}" is raised${state ? ` as "${state}"` : ''}.` : `The alert "${name}" is not raised${state ? ` as "${state}"` : ''}.`,
    found: (rows) => h.describeAlerts(rows || []),
    hint: not ? 'the list shows the alerts raised now; check the alert\'s state in the agent\'s API: Then the agent should report the alert "…" as "CLEAR"' : 'name an alert as its configuration does; the list shows only raised alerts (warning or critical).',
  });
});

/**
 * Open an alert's own page from the list of raised alerts (its name), and wait for its title.
 *
 * Example #1: When I open the alert "webship_test_raised"
 * Example #2: When I open the alert "webship_test_critical"
 * Example #3: And we open the alert "webship_test_raised"
 * Example #4: When open the alert "webship test raised"
 * Example #5: Given I open the alert "webship_test_critical"
 */
When(/^(?:I |we )*open the alert "([^"]*)"$/, async function (name) {
  await openList(this, 'Alerts', 'alerts');
  const link = this.page.locator(h.sel(this, 'alert name')).filter({ hasText: h.alertPattern(name) });
  await h.shown(this, link, {
    message: `The list of raised alerts has no alert "${name}".`,
    found: async () => h.describeAlerts(await h.alertRows(this)),
    hint: 'an alert that is clear is not listed; name an alert as its configuration does.',
  }, 'step');
  await h.clickLocator(this.page, link, name, { world: this });
  await h.shown(this, this.page.getByRole('heading', { level: 1, name: h.alertPattern(name) }), {
    message: `The page of the alert "${name}" did not open.`,
    found: async () => h.headings(this),
    hint: 'the alert\'s name in the list opens its page.',
  }, 'page');
});

/**
 * The page of an alert shows its state beside its title ("warning", "critical", "clear").
 *
 * Example #1: Then the alert page should show the state "warning"
 * Example #2: Then the alert page should show the state "critical"
 * Example #3: And the alert page should not show the state "clear"
 * Example #4: Then alert page should show the state "warning"
 * Example #5: But the alert page should not show the state "critical"
 */
Then(/^(?:the )*alert page should( not)* show the state "([^"]*)"$/, async function (not, state) {
  const title = this.page.getByRole('heading', { level: 1 });
  await h.shown(this, title, { message: 'The page is not an alert\'s page: it has no title.', found: async () => h.headings(this), hint: 'open one first: When I open the alert "webship_test_raised"' }, 'page');
  // The state is the pill beside the title.
  const pill = title.first().locator('xpath=..').locator(h.sel(this, 'alert state'));
  await h.eventually(this, async () => ((await pill.count()) ? h.clean(await pill.first().innerText()).toLowerCase() : ''), (s) => (s === state.toLowerCase()) !== !!not, {
    message: not ? `The alert page shows the state "${state}".` : `The alert page does not show the state "${state}".`,
    found: (s) => (s ? `it shows "${s}"` : 'it shows no state beside its title'),
    hint: 'the page shows the state the alert has now: warning, critical or clear.',
  });
});

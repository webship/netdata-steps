/**
 * @file The agent's console page and the frame of the dashboard: opening them, the main menu and its alert counters,
 * live or paused, the time range, and the tree of metric sections.
 */
const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./monitoring-helpers');

/**
 * Open the agent's own console page (the page at the agent's address: the node, its database and the sign-in panel),
 * and wait until it offers the dashboard.
 *
 * Example #1: Given I am on the agent console
 * Example #2: When I open the agent console
 * Example #3: And we open the agent console
 * Example #4: Given am on the agent console
 * Example #5: When open the agent console
 */
Given(/^(?:I |we )*(?:am on|open) the agent console$/, async function () {
  await h.openConsole(this);
});

/**
 * Open a tab of the agent console by its button at the foot of the page: "Database", "System", "Modules" or
 * "Directories".
 *
 * Example #1: When I open the "System" tab of the agent console
 * Example #2: When I open the "Modules" tab of the agent console
 * Example #3: And we open the "Directories" tab of the agent console
 * Example #4: When open the "Database" tab of the agent console
 * Example #5: Given I open the "System" tab of the agent console
 */
When(/^(?:I |we )*open the "([^"]*)" tab of the agent console$/, async function (name) {
  const button = this.page.getByRole('button', { name, exact: true });
  await h.shown(this, button, {
    message: `The agent console has no tab "${name}".`,
    found: async () => `the tabs ${h.quoted(await h.visibleTexts(this.page.getByRole('button')))}`,
    hint: 'open the console first: Given I am on the agent console; its tabs are "Database", "System", "Modules" and "Directories".',
  });
  await h.clickLocator(this.page, button, name, { world: this });
});

/**
 * The agent console names the node at its top, or does not.
 *
 * Example #1: Then the agent console should show the node "webship-node"
 * Example #2: Then the agent console should not show the node "production"
 * Example #3: And the agent console should show the node "webship-node"
 * Example #4: Then agent console should show the node "webship-node"
 * Example #5: But the agent console should not show the node "staging"
 */
Then(/^(?:the )*agent console should( not)* show the node "([^"]*)"$/, async function (not, name) {
  await h.shown(this, h.skipLink(this), {
    message: 'The page is not the agent console.',
    found: async () => h.headings(this),
    hint: 'open it first: Given I am on the agent console',
  }, 'page');
  const node = this.page.getByText(name, { exact: true });
  const miss = {
    message: not ? `The agent console shows the node "${name}".` : `The agent console does not show the node "${name}".`,
    found: async () => `the page starts with "${h.excerpt(await this.page.locator('body').innerText(), 80)}"`,
    hint: 'the console names the node the agent runs on: its host name, or the hostname of its settings.',
  };
  if (not) await h.gone(this, node, miss);
  else await h.shown(this, node, miss, 'step');
});

/**
 * Leave the agent console for the dashboard without signing in ("Skip and use the dashboard anonymously."), and wait
 * until the dashboard is drawn.
 *
 * Example #1: When I skip the sign-in
 * Example #2: And we skip the sign-in
 * Example #3: When skip the sign-in
 * Example #4: Given I skip the sign-in
 * Example #5: Then I skip the sign-in
 */
When(/^(?:I |we )*skip the sign-in$/, async function () {
  await h.shown(this, h.skipLink(this), {
    message: 'The page offers no way to use the dashboard without signing in.',
    found: async () => h.headings(this),
    hint: 'open the agent console first: Given I am on the agent console',
  }, 'page');
  await h.clickLocator(this.page, h.skipLink(this), 'Skip and use the dashboard anonymously.', { world: this });
  await h.dashboardShown(this);
  await this.smartSettle();
});

/**
 * Open the dashboard the agent ships (launchUrl + worldParameters.monitoring.dashboard, "/v3/"), without signing in,
 * and wait until its main menu is drawn.
 *
 * Example #1: Given I am on the dashboard
 * Example #2: When I open the dashboard
 * Example #3: And we open the dashboard
 * Example #4: Given am on the dashboard
 * Example #5: When open the dashboard
 */
Given(/^(?:I |we )*(?:am on|open) the dashboard$/, async function () {
  await h.openDashboard(this);
});

/**
 * Open a page of the dashboard from its main menu ("Nodes", "Metrics", "Alerts", "Events"), opening the dashboard
 * first when the page is not on it.
 *
 * Example #1: When I open "Alerts" from the menu
 * Example #2: When I open "Nodes" from the menu
 * Example #3: And we open "Metrics" from the menu
 * Example #4: When open "Events" from the menu
 * Example #5: Given I open "Alerts" from the menu
 */
When(/^(?:I |we )*open "([^"]*)" from the menu$/, async function (name) {
  await h.ensureDashboard(this);
  const item = h.menuItem(this, name);
  await h.shown(this, item, {
    message: `The menu has no item "${name}".`,
    found: async () => `the items ${h.quoted(await h.menuNames(this))}`,
    hint: 'name an item as the menu shows it, letter case included.',
  });
  // The item's own words, not its middle: an item may hold a button of its own (the node count of "Nodes").
  await h.clickLocator(this.page, item.first().getByText(name, { exact: true }), name, { world: this });
});

/**
 * The main menu offers an item, or does not.
 *
 * Example #1: Then the menu should offer "Alerts"
 * Example #2: Then the menu should not offer "Billing"
 * Example #3: And the menu should offer "Metrics"
 * Example #4: Then menu should offer "Nodes"
 * Example #5: But the menu should not offer "Reports"
 */
Then(/^(?:the )*menu should( not)* offer "([^"]*)"$/, async function (not, name) {
  await h.ensureDashboard(this);
  const miss = {
    message: not ? `The menu offers "${name}".` : `The menu does not offer "${name}".`,
    found: async () => `the items ${h.quoted(await h.menuNames(this))}`,
    hint: not ? 'the item is there: check the name the scenario gives.' : 'name an item as the menu shows it, letter case included.',
  };
  if (not) await h.gone(this, h.menuItem(this, name), miss, 'lookup');
  else await h.shown(this, h.menuItem(this, name), miss);
});

/**
 * The counters beside "Alerts" in the main menu: how many alerts are raised as warning, and as critical. The count is
 * read again until it holds.
 *
 * Example #1: Then the menu should count 1 warning alert
 * Example #2: Then the menu should count 1 critical alert
 * Example #3: And the menu should not count 0 warning alerts
 * Example #4: Then menu should count 2 warning alerts
 * Example #5: Then the menu should count 0 critical alerts
 */
Then(/^(?:the )*menu should( not)* count (\d+) (warning|critical) alerts?$/, async function (not, count, kind) {
  await h.ensureDashboard(this);
  const counter = this.page.locator(h.sel(this, kind === 'warning' ? 'menu warnings' : 'menu criticals'));
  await h.shown(this, counter, {
    message: `The menu shows no counter of ${kind} alerts.`,
    found: async () => `the items ${h.quoted(await h.menuNames(this))}`,
    hint: 'the counters stand beside "Alerts" in the main menu once the dashboard has read the alerts.',
  }, 'page');
  await h.eventually(this, async () => Number(h.clean(await counter.first().innerText())), (n) => (n === Number(count)) !== !!not, {
    message: not ? `The menu counts ${count} ${kind} alerts.` : `The menu does not count ${count} ${kind} alerts.`,
    found: (n) => `it counts ${n}`,
    hint: 'see which alerts are raised: When I open "Alerts" from the menu',
  });
});

/**
 * Pause the dashboard's automatic refresh, or resume it, with the "Live" / "Paused" button of the top bar; the step
 * waits until the button says the new state. A dashboard that is already so is left as it is.
 *
 * Example #1: When I pause the live refresh
 * Example #2: When I resume the live refresh
 * Example #3: And we pause the live refresh
 * Example #4: When resume the live refresh
 * Example #5: Given I pause the live refresh
 */
When(/^(?:I |we )*(pause|resume) the live refresh$/, async function (action) {
  await h.ensureDashboard(this);
  const button = h.liveButton(this);
  await h.shown(this, button, { message: 'The top bar has no "Live" or "Paused" button.', found: async () => h.headings(this), hint: 'open the dashboard first: Given I am on the dashboard' }, 'page');
  const wanted = action === 'pause' ? 'Paused' : 'Live';
  if ((await h.liveState(this)) !== wanted) {
    await h.clickLocator(this.page, button, (await h.liveState(this)) || 'Live', { world: this });
  }
  await h.eventually(this, () => h.liveState(this), (s) => s === wanted, {
    message: `The dashboard did not ${action} its automatic refresh.`,
    found: (s) => `the button says "${s}"`,
    hint: 'the button of the top bar beside the time range switches between "Live" and "Paused".',
  });
  await this.smartSettle();
});

/**
 * The dashboard refreshes by itself ("Live") or not ("Paused"), as the button of the top bar says.
 *
 * Example #1: Then the dashboard should be live
 * Example #2: Then the dashboard should be paused
 * Example #3: And the dashboard should not be paused
 * Example #4: Then dashboard should be live
 * Example #5: But the dashboard should not be live
 */
Then(/^(?:the )*dashboard should( not)* be (live|paused)$/, async function (not, state) {
  await h.ensureDashboard(this);
  const wanted = state === 'live' ? 'Live' : 'Paused';
  await h.shown(this, h.liveButton(this), { message: 'The top bar has no "Live" or "Paused" button.', found: async () => h.headings(this), hint: 'open the dashboard first: Given I am on the dashboard' }, 'page');
  await h.eventually(this, () => h.liveState(this), (s) => (s === wanted) !== !!not, {
    message: not ? `The dashboard is ${state}.` : `The dashboard is not ${state}.`,
    found: (s) => `the button says "${s}"`,
    hint: state === 'live' ? 'resume it: When I resume the live refresh' : 'pause it: When I pause the live refresh',
  });
});

/**
 * Choose a time range of the picker the top bar opens ("Last 5 min" ... "Last 2 years") and apply it.
 *
 * Example #1: When I choose the time range "Last 1 hour"
 * Example #2: When I choose the time range "Last 5 min"
 * Example #3: And we choose the time range "Last 6 hours"
 * Example #4: When choose the time range "Last 1 day"
 * Example #5: Given I choose the time range "Last 15 min"
 */
When(/^(?:I |we )*choose the time range "([^"]*)"$/, async function (range) {
  await h.ensureDashboard(this);
  const page = this.page;
  const opener = h.timeButton(this);
  await h.shown(this, opener, { message: 'The top bar shows no time range.', found: async () => h.headings(this), hint: 'open the dashboard first: Given I am on the dashboard' }, 'page');
  await h.clickLocator(page, opener, 'the time range', { world: this });
  const picker = page.locator(h.sel(this, 'time picker'));
  await h.shown(this, picker, { message: 'The time range picker did not open.', hint: 'the time range is the button of the top bar beside "Live".' });
  const preset = picker.locator(h.sel(this, 'time preset')).filter({ hasText: h.wholeText(range) });
  await h.shown(this, preset, {
    message: `The time range picker offers no "${range}".`,
    found: async () => `the ranges ${h.quoted(await h.visibleTexts(picker.locator(h.sel(this, 'time preset'))))}`,
    hint: 'name a range as the picker shows it, such as "Last 1 hour".',
  });
  await h.clickLocator(page, preset, range, { world: this });
  await h.clickLocator(page, picker.getByRole('button', { name: 'Apply', exact: true }), 'Apply', { world: this });
  await h.eventually(this, () => h.timeRange(this), (r) => h.sameRange(r, range), {
    message: `The dashboard did not change to the time range "${range}".`,
    found: (r) => `the top bar shows "${r}"`,
    hint: 'check the range in the picker, then "Apply".',
  });
  await this.smartSettle();
});

/**
 * The time range the top bar shows ("Last 15 min" or "15 min", "1 hour"): the words "Last" may be left out.
 *
 * Example #1: Then the time range should be "Last 15 min"
 * Example #2: Then the time range should be "1 hour"
 * Example #3: And the time range should not be "Last 5 min"
 * Example #4: Then time range should be "Last 6 hours"
 * Example #5: But the time range should not be "1 day"
 */
Then(/^(?:the )*time range should( not)* be "([^"]*)"$/, async function (not, range) {
  await h.ensureDashboard(this);
  await h.shown(this, h.timeButton(this), { message: 'The top bar shows no time range.', found: async () => h.headings(this), hint: 'open the dashboard first: Given I am on the dashboard' }, 'page');
  await h.eventually(this, () => h.timeRange(this), (r) => h.sameRange(r, range) !== !!not, {
    message: not ? `The time range is "${range}".` : `The time range is not "${range}".`,
    found: (r) => `the top bar shows "${r}"`,
    hint: 'choose one: When I choose the time range "Last 1 hour"',
  });
});

/**
 * Open a section of the metrics from the tree of sections beside the charts ("Memory", "Network"), and wait until its
 * heading shows. A name the tree holds twice ("Memory" of the system and of the apps) opens the first, top to bottom.
 *
 * Example #1: When I open the "Memory" section
 * Example #2: When I open the "Network" section
 * Example #3: And we open the "Compute" section
 * Example #4: When open the "Storage" section
 * Example #5: Given I open the "Processes" section
 */
When(/^(?:I |we )*open the "([^"]*)" section$/, async function (name) {
  await h.ensureDashboard(this);
  const tree = h.sectionsTree(this);
  await h.shown(this, tree, { message: 'The page shows no tree of metric sections.', found: async () => h.headings(this), hint: 'open the metrics first: When I open "Metrics" from the menu' }, 'page');
  const item = tree.getByRole('treeitem', { name, exact: true }).filter({ visible: true });
  await h.shown(this, item, {
    message: `The tree of sections has no section "${name}".`,
    found: async () => `the sections ${h.quoted(await h.sectionNames(this))}`,
    hint: 'name a section as the tree shows it, letter case included; a section the agent has no metrics for is not there.',
  });
  await h.clickLocator(this.page, item.first(), name, { world: this });
  await h.shown(this, this.page.getByRole('main').getByRole('heading', { name, exact: true }), {
    message: `The section "${name}" did not open: no heading "${name}" shows.`,
    found: async () => h.headings(this),
    hint: 'the dashboard scrolls to the section it opens; check the section\'s name in the tree.',
  }, 'step');
});

/**
 * The tree of metric sections includes a section, or does not (a section shows only when the agent has metrics for
 * it).
 *
 * Example #1: Then the sections should include "Memory"
 * Example #2: Then the sections should not include "Kubernetes"
 * Example #3: And the sections should include "Network"
 * Example #4: Then sections should include "Compute"
 * Example #5: But the sections should not include "Databases"
 */
Then(/^(?:the )*sections should( not)* include "([^"]*)"$/, async function (not, name) {
  await h.ensureDashboard(this);
  const tree = h.sectionsTree(this);
  await h.shown(this, tree, { message: 'The page shows no tree of metric sections.', found: async () => h.headings(this), hint: 'open the metrics first: When I open "Metrics" from the menu' }, 'page');
  const item = tree.getByRole('treeitem', { name, exact: true });
  const miss = {
    message: not ? `The sections include "${name}".` : `The sections do not include "${name}".`,
    found: async () => `the sections ${h.quoted(await h.sectionNames(this))}`,
    hint: not ? 'the agent has metrics for it.' : 'name a section as the tree shows it; a section shows only when the agent has metrics for it.',
  };
  if (not) await h.gone(this, item, miss, 'lookup');
  else await h.shown(this, item, miss, 'step');
});

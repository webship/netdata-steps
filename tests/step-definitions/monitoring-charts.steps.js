/**
 * @file The charts of the dashboard: jumping to one through the box that filters or jumps to a chart, and what its card
 * shows (its title, the dimensions and values of its legend, the alerts raised on it).
 *
 * The dashboard draws only the charts near the view, so a step about a chart far down the page jumps to it first.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./monitoring-helpers');

/**
 * Jump to a chart by its context ("system.cpu"), as a person does with the box above the charts ("filter or jump"):
 * click it, type the context, pick the option that jumps to it, and wait until the chart's card shows.
 *
 * Example #1: When I jump to the chart "system.uptime"
 * Example #2: When I jump to the chart "system.cpu"
 * Example #3: And we jump to the chart "system.ram"
 * Example #4: When jump to the chart "system.load"
 * Example #5: Given I jump to the chart "system.io"
 */
When(/^(?:I |we )*jump to the chart "([^"]*)"$/, async function (context) {
  await h.ensureDashboard(this);
  const page = this.page;
  const box = page.getByRole('combobox', { name: 'Filter or jump to a chart', exact: true });
  await h.shown(this, box.or(page.locator(h.sel(this, 'chart jump'))), {
    message: 'The page shows no box to filter or jump to a chart.',
    found: async () => h.headings(this),
    hint: 'open the metrics first: When I open "Metrics" from the menu',
  }, 'page');
  // At rest the box is covered by the words it shows ("No filters · filter or jump…"): a person clicks them, and the
  // box takes the focus.
  await h.ifShown(page.locator(h.sel(this, 'chart jump')), this, (words) => h.clickLocator(page, words, 'filter or jump', { world: this }));
  // The option of the chart itself reads "<context>, <context> · <section>"; other options only mention the context.
  await h.chooseOption(page, box, new RegExp(`^${h.escape(context)},`), {
    world: this,
    name: 'filter or jump to a chart',
    type: context,
    hint: 'name a chart by its context, as its card shows it under the title (such as "system.cpu").',
  });
  await h.chartShown(this, context);
});

/**
 * The page shows a chart, by its title ("Total CPU utilization") or its context ("system.cpu"), or does not. The
 * dashboard draws only the charts near the view: jump to one far down the page first.
 *
 * Example #1: Then the chart "System Uptime" should be shown
 * Example #2: Then the chart "system.cpu" should be shown
 * Example #3: And the chart "Total CPU utilization" should be shown
 * Example #4: Then chart "system.uptime" should be shown
 * Example #5: But the chart "Kubernetes pods" should not be shown
 */
Then(/^(?:the )*chart "([^"]*)" should( not)* be shown$/, async function (name, not) {
  await h.ensureDashboard(this);
  if (not) {
    await h.gone(this, h.chartCard(this, name), {
      message: `The page shows the chart "${name}".`,
      found: async () => `the charts ${h.quoted(await h.chartTitles(this))}`,
      hint: 'the chart is on the page: check the name the scenario gives.',
    });
  } else {
    await h.chartShown(this, name);
  }
});

/**
 * The legend of a chart lists a dimension ("user" of the CPU chart, "uptime"), or does not.
 *
 * Example #1: Then the chart "System Uptime" should show the dimension "uptime"
 * Example #2: Then the chart "system.cpu" should show the dimension "user"
 * Example #3: And the chart "system.cpu" should not show the dimension "guest_nice"
 * Example #4: Then chart "system.uptime" should show the dimension "uptime"
 * Example #5: But the chart "System Uptime" should not show the dimension "downtime"
 */
Then(/^(?:the )*chart "([^"]*)" should( not)* show the dimension "([^"]*)"$/, async function (name, not, dimension) {
  await h.ensureDashboard(this);
  const card = await h.chartShown(this, name);
  await h.eventually(this, () => h.legendRows(card), (rows) => rows.some((r) => r.name === dimension) !== !!not, {
    message: not ? `The chart "${name}" shows the dimension "${dimension}".` : `The chart "${name}" does not show the dimension "${dimension}".`,
    found: (rows) => `its legend lists ${h.quoted((rows || []).map((r) => r.name))}`,
    hint: 'name a dimension as the chart\'s legend shows it, letter case included.',
  });
});

/**
 * The legend of a chart shows values (its last value of each dimension), or none yet ("-"): the agent collects the
 * chart and the dashboard has read it.
 *
 * Example #1: Then the chart "System Uptime" should show data
 * Example #2: Then the chart "system.cpu" should show data
 * Example #3: And the chart "system.ram" should show data
 * Example #4: Then chart "system.uptime" should show data
 * Example #5: Then the chart "system.load" should not show data
 */
Then(/^(?:the )*chart "([^"]*)" should( not)* show data$/, async function (name, not) {
  await h.ensureDashboard(this);
  const card = await h.chartShown(this, name);
  const hasData = (rows) => (rows || []).some((r) => r.last && r.last !== '-');
  await h.eventually(this, () => h.legendRows(card), (rows) => hasData(rows) !== !!not, {
    message: not ? `The chart "${name}" shows data.` : `The chart "${name}" shows no data.`,
    found: (rows) => ((rows || []).length ? `its legend reads ${h.quoted(rows.map((r) => `${r.name} ${r.last}`))}` : 'its legend lists no dimension'),
    hint: not ? 'the agent collects this chart.' : 'the agent shows a value once it has collected the chart; check it in the agent\'s API: Then the agent should have data for the chart "system.cpu"',
  });
});

/**
 * The card of a chart says an alert is raised on it (the alerts button at its top: "1 warning, <alert>"), or does not.
 *
 * Example #1: Then the chart "System Uptime" should show the raised alert "webship_test_raised"
 * Example #2: Then the chart "system.uptime" should show the raised alert "webship_test_critical"
 * Example #3: And the chart "System Uptime" should not show the raised alert "webship_test_clear"
 * Example #4: Then chart "system.uptime" should show the raised alert "webship_test_raised"
 * Example #5: But the chart "system.cpu" should not show the raised alert "webship_test_raised"
 */
Then(/^(?:the )*chart "([^"]*)" should( not)* show the raised alert "([^"]*)"$/, async function (name, not, alert) {
  await h.ensureDashboard(this);
  const card = await h.chartShown(this, name);
  const names = (label) => label.split('|').flatMap((part) => part.split(',').map((t) => t.trim()));
  await h.eventually(this, () => h.chartAlerts(card), (label) => names(label).includes(alert) !== !!not, {
    message: not ? `The chart "${name}" shows the raised alert "${alert}".` : `The chart "${name}" does not show the raised alert "${alert}".`,
    found: (label) => (label ? `its alerts button says "${label}"` : 'it shows no raised alert'),
    hint: 'name the alert as its configuration does (underscores included); the card shows an alert while it is raised.',
  });
});

/**
 * @file The agent's own API (under /api of launchUrl), read only: its node, whether it is claimed, its host labels,
 * its charts and their data, and the state of its alerts. No browser page is needed; each value is read again until
 * it holds.
 */
const { Then } = require('@cucumber/cucumber');
const h = require('./monitoring-helpers');

/** The agent's description (GET /api/v1/info). */
function info(world) {
  return h.api(world, '/v1/info');
}

/**
 * The agent is claimed (connected to a cloud account) or not. A suite's own site never is.
 *
 * Example #1: Then the agent should not be claimed
 * Example #2: Then the agent should be claimed
 * Example #3: And the agent should not be claimed
 * Example #4: Then agent should not be claimed
 * Example #5: But the agent should not be claimed
 */
Then(/^(?:the )*agent should( not)* be claimed$/, async function (not) {
  await h.eventually(this, async () => (await info(this))['agent-claimed'], (claimed) => !!claimed !== !!not, {
    message: not ? 'The agent is claimed.' : 'The agent is not claimed.',
    found: (claimed) => `its API says "agent-claimed": ${claimed}`,
    hint: not ? 'an agent is claimed with a claim token in its settings or its environment; a test site gives none.' : 'an agent is claimed with a token of a cloud account; a test site is never claimed.',
  });
});

/**
 * The agent reports the node it runs on (its host name), or does not.
 *
 * Example #1: Then the agent should report the node "webship-node"
 * Example #2: Then the agent should not report the node "production"
 * Example #3: And the agent should report the node "webship-node"
 * Example #4: Then agent should report the node "webship-node"
 * Example #5: But the agent should not report the node "staging"
 */
Then(/^(?:the )*agent should( not)* report the node "([^"]*)"$/, async function (not, name) {
  await h.eventually(this, async () => (await info(this)).mirrored_hosts || [], (hosts) => hosts.includes(name) !== !!not, {
    message: not ? `The agent reports the node "${name}".` : `The agent does not report the node "${name}".`,
    found: (hosts) => `it reports ${h.quoted(hosts || [])}`,
    hint: 'an agent reports the node it runs on and the nodes that stream to it.',
  });
});

/**
 * The agent has a host label with a value (the [host labels] of its settings), or does not.
 *
 * Example #1: Then the agent should have the host label "role" set to "webship-test"
 * Example #2: Then the agent should have the host label "environment" set to "test"
 * Example #3: And the agent should not have the host label "environment" set to "production"
 * Example #4: Then agent should have the host label "role" set to "webship-test"
 * Example #5: But the agent should not have the host label "role" set to "database"
 */
Then(/^(?:the )*agent should( not)* have the host label "([^"]*)" set to "([^"]*)"$/, async function (not, label, value) {
  await h.eventually(this, async () => (await info(this)).host_labels || {}, (labels) => (labels[label] === value) !== !!not, {
    message: not ? `The agent has the host label "${label}" set to "${value}".` : `The agent does not have the host label "${label}" set to "${value}".`,
    found: (labels) => (label in (labels || {}) ? `"${label}" is "${labels[label]}"` : `it has no host label "${label}"; its own labels are ${h.quoted(Object.keys(labels || {}).filter((k) => !k.startsWith('_')))}`),
    hint: 'host labels are set in the [host labels] section of the agent\'s settings.',
  });
});

/**
 * The agent collects a chart, by its context ("system.cpu"), or does not.
 *
 * Example #1: Then the agent should have the chart "system.uptime"
 * Example #2: Then the agent should have the chart "system.cpu"
 * Example #3: And the agent should not have the chart "k8s.pods"
 * Example #4: Then agent should have the chart "system.ram"
 * Example #5: But the agent should not have the chart "mysql.queries"
 */
Then(/^(?:the )*agent should( not)* have the chart "([^"]*)"$/, async function (not, chart) {
  await h.eventually(this, async () => Object.keys((await h.api(this, '/v1/charts')).charts || {}), (charts) => charts.includes(chart) !== !!not, {
    message: not ? `The agent has the chart "${chart}".` : `The agent does not have the chart "${chart}".`,
    found: (charts) => `it has ${(charts || []).length} charts, such as ${h.quoted((charts || []).filter((c) => c.startsWith(chart.split('.')[0])).slice(0, 8))}`,
    hint: 'name a chart by its id, as a chart\'s card shows it under its title; a chart shows once a collector finds what it measures.',
  });
});

/**
 * The agent has values of a chart for the last minute (GET /api/v1/data), or none.
 *
 * Example #1: Then the agent should have data for the chart "system.uptime"
 * Example #2: Then the agent should have data for the chart "system.cpu"
 * Example #3: And the agent should have data for the chart "system.ram"
 * Example #4: Then agent should have data for the chart "system.load"
 * Example #5: Then the agent should not have data for the chart "system.uptime"
 */
Then(/^(?:the )*agent should( not)* have data for the chart "([^"]*)"$/, async function (not, chart) {
  const read = async () => {
    const data = await h.api(this, `/v1/data?chart=${encodeURIComponent(chart)}&after=-60&points=5&format=json`);
    const rows = (data && data.data) || [];
    return rows.filter((row) => row.slice(1).some((v) => v !== null)).length;
  };
  await h.eventually(this, read, (n) => (n > 0) !== !!not, {
    message: not ? `The agent has data for the chart "${chart}".` : `The agent has no data for the chart "${chart}".`,
    found: (n) => `it gave ${n} points with values for the last minute`,
    hint: 'check that the agent has the chart: Then the agent should have the chart "system.cpu"',
  });
});

/**
 * The agent's API gives an alert a state: "CLEAR", "WARNING", "CRITICAL", "UNDEFINED", "UNINITIALIZED" (any letter
 * case). The alert is named as its configuration names it.
 *
 * Example #1: Then the agent should report the alert "webship_test_raised" as "WARNING"
 * Example #2: Then the agent should report the alert "webship_test_clear" as "CLEAR"
 * Example #3: And the agent should report the alert "webship_test_critical" as "CRITICAL"
 * Example #4: Then agent should report the alert "webship_test_raised" as "warning"
 * Example #5: But the agent should not report the alert "webship_test_clear" as "WARNING"
 */
Then(/^(?:the )*agent should( not)* report the alert "([^"]*)" as "([^"]*)"$/, async function (not, name, status) {
  const wanted = status.toUpperCase();
  await h.eventually(this, () => h.apiAlerts(this), (alerts) => (!!alerts[name] && alerts[name].status === wanted) !== !!not, {
    message: not ? `The agent reports the alert "${name}" as "${wanted}".` : `The agent does not report the alert "${name}" as "${wanted}".`,
    found: (alerts) => (alerts && alerts[name] ? `it reports "${alerts[name].status}"` : `it has no alert "${name}"; its alerts include ${h.quoted(Object.keys(alerts || {}).filter((n) => n.includes(name.split('_')[0])).slice(0, 8))}`),
    hint: 'name an alert as its configuration does (underscores included); a state is CLEAR, WARNING or CRITICAL.',
  });
});

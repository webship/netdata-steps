@must-fail
Feature: Assertions that must fail
  Each scenario asserts what the test site is not, at its last step. tests/check-must-fail.js runs them and checks
  that each one fails with the message of its description, a hint and the page, so that a step that would pass
  anywhere is caught. They only read the agent.

  Scenario: The console does not name another node
    Fails with: The agent console does not show the node "production".
    Given I am on the agent console
    Then the agent console should show the node "production"

  Scenario: The console names its node
    Fails with: The agent console shows the node "webship-node".
    Given I am on the agent console
    Then the agent console should not show the node "webship-node"

  Scenario: The console has no tab that is not there
    Fails with: The agent console has no tab "Billing".
    Given I am on the agent console
    When I open the "Billing" tab of the agent console

  Scenario: The menu has no item that is not there
    Fails with: The menu does not offer "Billing".
    Given I am on the dashboard
    Then the menu should offer "Billing"

  Scenario: The menu offers its items
    Fails with: The menu offers "Alerts".
    Given I am on the dashboard
    Then the menu should not offer "Alerts"

  Scenario: The menu cannot open an item that is not there
    Fails with: The menu has no item "Billing".
    Given I am on the dashboard
    When I open "Billing" from the menu

  Scenario: The menu counts one warning
    Fails with: The menu does not count 3 warning alerts.
    Given I am on the dashboard
    Then the menu should count 3 warning alerts

  Scenario: A live dashboard is not paused
    Fails with: The dashboard is not paused.
    Given I am on the dashboard
    Then the dashboard should be paused

  Scenario: A paused dashboard is not live
    Fails with: The dashboard is not live.
    Given I am on the dashboard
    When I pause the live refresh
    Then the dashboard should be live

  Scenario: The default time range is not another
    Fails with: The time range is not "Last 6 hours".
    Given I am on the dashboard
    Then the time range should be "Last 6 hours"

  Scenario: The picker offers no time range that is not there
    Fails with: The time range picker offers no "Last 3 weeks".
    Given I am on the dashboard
    When I choose the time range "Last 3 weeks"

  Scenario: The sections do not include one the agent has no metrics for
    Fails with: The sections do not include "Kubernetes".
    Given I am on the dashboard
    Then the sections should include "Kubernetes"

  Scenario: The sections include memory
    Fails with: The sections include "Memory".
    Given I am on the dashboard
    Then the sections should not include "Memory"

  Scenario: The tree cannot open a section that is not there
    Fails with: The tree of sections has no section "Kubernetes".
    Given I am on the dashboard
    When I open the "Kubernetes" section

  Scenario: The jump box offers no chart that is not there
    Fails with: "filter or jump to a chart" offered no option
    Given I am on the dashboard
    When I jump to the chart "k8s.pods"

  Scenario: A chart far down the page is not drawn before a jump
    Fails with: The page shows no chart "System Uptime".
    Given I am on the dashboard
    Then the chart "System Uptime" should be shown

  Scenario: A chart that was jumped to is shown
    Fails with: The page shows the chart "System Uptime".
    Given I am on the dashboard
    When I jump to the chart "system.uptime"
    Then the chart "System Uptime" should not be shown

  Scenario: A chart has no dimension that is not there
    Fails with: The chart "System Uptime" does not show the dimension "downtime".
    Given I am on the dashboard
    When I jump to the chart "system.uptime"
    Then the chart "System Uptime" should show the dimension "downtime"

  Scenario: A chart the agent collects shows data
    Fails with: The chart "System Uptime" shows data.
    Given I am on the dashboard
    When I jump to the chart "system.uptime"
    Then the chart "System Uptime" should not show data

  Scenario: A clear alert is not shown raised on its chart
    Fails with: The chart "System Uptime" does not show the raised alert "webship_test_clear".
    Given I am on the dashboard
    When I jump to the chart "system.uptime"
    Then the chart "System Uptime" should show the raised alert "webship_test_clear"

  Scenario: The list of nodes has no node that is not there
    Fails with: The list of nodes has no row "production".
    Given I am on the dashboard
    Then the node "production" should be listed

  Scenario: The list of nodes has no column that is not there
    Fails with: The list of nodes has no column "Owner".
    Given I am on the dashboard
    Then the node "webship-node" should show "admin" in the "Owner" column

  Scenario: The node's alerts cell does not read another count
    Fails with: The "Alerts" cell of the node "webship-node" does not show "7".
    Given I am on the dashboard
    Then the node "webship-node" should show "7" in the "Alerts" column

  Scenario: A clear alert is not raised
    Fails with: The alert "webship_test_clear" is not raised.
    Given I am on the dashboard
    Then the alert "webship_test_clear" should be raised

  Scenario: A warning is not raised as critical
    Fails with: The alert "webship_test_raised" is not raised as "critical".
    Given I am on the dashboard
    Then the alert "webship_test_raised" should be raised as "critical"

  Scenario: A raised alert is raised
    Fails with: The alert "webship_test_critical" is raised.
    Given I am on the dashboard
    Then the alert "webship_test_critical" should not be raised

  Scenario: The list cannot open an alert that is clear
    Fails with: The list of raised alerts has no alert "webship_test_clear".
    Given I am on the dashboard
    When I open the alert "webship_test_clear"

  Scenario: A warning's page does not say critical
    Fails with: The alert page does not show the state "critical".
    Given I am on the dashboard
    When I open the alert "webship_test_raised"
    Then the alert page should show the state "critical"

  Scenario: The test agent is not claimed
    Fails with: The agent is not claimed.
    Given I am on the dashboard
    Then the agent should be claimed

  Scenario: The agent does not report another node
    Fails with: The agent does not report the node "production".
    Given I am on the dashboard
    Then the agent should report the node "production"

  Scenario: The agent has no host label of another value
    Fails with: The agent does not have the host label "role" set to "database".
    Given I am on the dashboard
    Then the agent should have the host label "role" set to "database"

  Scenario: The agent has no chart that is not collected
    Fails with: The agent does not have the chart "k8s.pods".
    Given I am on the dashboard
    Then the agent should have the chart "k8s.pods"

  Scenario: The agent has data for the uptime
    Fails with: The agent has data for the chart "system.uptime".
    Given I am on the dashboard
    Then the agent should not have data for the chart "system.uptime"

  Scenario: A raised alert is not clear in the API
    Fails with: The agent does not report the alert "webship_test_raised" as "CLEAR".
    Given I am on the dashboard
    Then the agent should report the alert "webship_test_raised" as "CLEAR"

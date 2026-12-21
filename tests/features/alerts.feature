Feature: Nodes and alerts
  The list of nodes, the list of raised alerts and an alert's own page.

  Scenario: The node is listed with its alerts
    Given I am on the dashboard
    When I open "Nodes" from the menu
    Then the node "webship-node" should be listed
    And the node "production" should not be listed
    And the node "webship-node" should show "1" in the "Alerts" column
    And the node "webship-node" should show "%" in the "CPU" column

  Scenario: The raised alerts
    Given I am on the dashboard
    When I open "Alerts" from the menu
    Then the alert "webship_test_raised" should be raised as "warning"
    And the alert "webship_test_critical" should be raised as "critical"
    And the alert "webship_test_clear" should not be raised
    And the alert "webship_test_raised" should not be raised as "critical"

  Scenario: An alert's own page
    Given I am on the dashboard
    When I open the alert "webship_test_raised"
    Then the alert page should show the state "warning"
    And the alert page should not show the state "critical"

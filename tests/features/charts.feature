Feature: Charts
  Jump to a chart by its context and read its card: its title, its legend and the alerts raised on it.

  Scenario: Jump to a chart and read its legend
    Given I am on the dashboard
    When I jump to the chart "system.uptime"
    Then the chart "System Uptime" should be shown
    And the chart "system.uptime" should show the dimension "uptime"
    And the chart "System Uptime" should not show the dimension "downtime"
    And the chart "System Uptime" should show data

  Scenario: The alerts raised on a chart
    Given I am on the dashboard
    When I jump to the chart "system.uptime"
    Then the chart "System Uptime" should show the raised alert "webship_test_raised"
    And the chart "System Uptime" should not show the raised alert "webship_test_clear"

  Scenario: A chart of the first section
    Given I am on the dashboard
    When I jump to the chart "system.cpu"
    Then the chart "Total CPU utilization" should be shown
    And the chart "system.cpu" should show the dimension "user"
    And the chart "system.cpu" should show data

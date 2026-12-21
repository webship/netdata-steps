Feature: The frame of the dashboard
  The main menu and its alert counters, the live refresh, the time range and the sections of metrics. What a scenario
  changes here lives in the browser only.

  Scenario: The main menu
    Given I am on the dashboard
    Then the menu should offer "Nodes"
    And the menu should offer "Metrics"
    And the menu should offer "Alerts"
    And the menu should not offer "Billing"

  Scenario: The alert counters of the menu
    Given I am on the dashboard
    Then the menu should count 1 warning alert
    And the menu should count 1 critical alert
    And the menu should not count 0 warning alerts

  Scenario: Pause and resume the live refresh
    Given I am on the dashboard
    Then the dashboard should be live
    When I pause the live refresh
    Then the dashboard should be paused
    When I resume the live refresh
    Then the dashboard should be live
    And the dashboard should not be paused

  Scenario: Choose a time range
    Given I am on the dashboard
    Then the time range should be "Last 15 min"
    When I choose the time range "Last 1 hour"
    Then the time range should be "1 hour"
    And the time range should not be "Last 15 min"

  Scenario: The sections of metrics
    Given I am on the dashboard
    Then the sections should include "Memory"
    And the sections should include "Network"
    And the sections should not include "Kubernetes"
    When I open the "Memory" section
    Then the chart "System RAM" should be shown

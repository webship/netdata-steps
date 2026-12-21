Feature: The agent's API
  What the agent says about itself: its node, its claim, its host labels, its charts and their data, and its alerts.

  Scenario: The node and its settings
    Then the agent should report the node "webship-node"
    And the agent should not be claimed
    And the agent should have the host label "role" set to "webship-test"
    And the agent should not have the host label "environment" set to "production"

  Scenario: Charts and their data
    Then the agent should have the chart "system.uptime"
    And the agent should not have the chart "k8s.pods"
    And the agent should have data for the chart "system.uptime"

  Scenario: The state of the alerts
    Then the agent should report the alert "webship_test_raised" as "WARNING"
    And the agent should report the alert "webship_test_critical" as "CRITICAL"
    And the agent should report the alert "webship_test_clear" as "CLEAR"

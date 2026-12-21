Feature: The agent's console page
  The page at the agent's address names the node, shows the agent's database and offers the dashboard without
  signing in.

  Scenario: The console names the node and offers the dashboard
    Given I am on the agent console
    Then the agent console should show the node "webship-node"
    And the agent console should not show the node "production"

  Scenario: The tabs of the console
    Given I am on the agent console
    When I open the "System" tab of the agent console
    Then I should see "Kernel"
    When I open the "Directories" tab of the agent console
    Then I should see "User config"
    When I open the "Database" tab of the agent console
    Then I should see "Retention"

  Scenario: Into the dashboard without signing in
    Given I am on the agent console
    When I skip the sign-in
    Then the menu should offer "Metrics"
    And the dashboard should be live

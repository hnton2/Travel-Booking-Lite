Feature: Search hotels
  As a traveller, I want to filter hotels by city and price
  so that I can find a place that fits my budget.

  @smoke @SEARCH-01
  Scenario Outline: A city is found with or without accents
    Given the guest is on the home page
    When the guest searches for "<city>" with a maximum price of 1000000
    Then the hotels listed are "Han River, Sea View" in that order

    Examples:
      | city    |
      | Đà Nẵng |
      | da nang |

  @SEARCH-02
  Scenario: A hotel priced exactly at the maximum is included
    Given the guest is on the home page
    When the guest searches for "Đà Nẵng" with a maximum price of 780000
    Then the hotels listed are "Han River" in that order

  @SEARCH-03
  Scenario: No hotel matches
    Given the guest is on the home page
    When the guest searches for "Atlantis" with a maximum price of 1000000
    Then the guest sees the message "Không có khách sạn phù hợp"

  @SEARCH-04
  Scenario: The server fails, then recovers
    Given the server will not answer the guest's next search
    When the guest opens that search
    Then the guest sees the message "Không tải được dữ liệu"
    When the guest retries
    Then 10 hotels are listed

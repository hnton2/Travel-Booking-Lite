Feature: Look up and cancel a booking
  As a guest with a booking, I want to view and cancel it by its id
  so that I can change my plans on my own.

  @smoke @CANCEL-01
  Scenario: Look up a booking by id, then cancel it
    Given the guest has a booking
    When the guest looks up that booking with its id in lower case
    And the guest cancels the booking and confirms
    Then the booking is shown as cancelled
    And the guest can no longer cancel it

  @CANCEL-02
  Scenario: The guest changes their mind when asked to confirm
    Given the guest has a booking
    And the guest has opened that booking
    When the guest starts to cancel but changes their mind
    Then the booking is still confirmed

  @CANCEL-03
  Scenario: The booking is cancelled elsewhere while the guest is viewing it
    Given the guest has a booking
    And the guest has opened that booking
    When that booking is cancelled elsewhere
    And the guest cancels the booking and confirms
    Then the booking is shown as cancelled

  @LOOKUP-01
  Scenario: The id is malformed
    When the guest looks up the id "ABC"
    Then the guest sees the lookup error "Mã booking có dạng BK- và số, ví dụ BK-1001."

  @LOOKUP-02
  Scenario: The id does not exist
    When the guest looks up the id "BK-999"
    Then the guest sees the message "Không tìm thấy booking"

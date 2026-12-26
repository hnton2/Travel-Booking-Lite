Feature: Book a hotel
  As a traveller, I want to review the total before I confirm
  so that I never book by mistake or book twice.

  Background:
    Given the guest is on the booking page of hotel "HT-001"

  @smoke @BOOK-01
  Scenario: Booking succeeds
    When the guest enters a stay of 3 nights starting in 30 days
    Then the review shows a total of "2.850.000 ₫"
    When the guest confirms the booking
    Then the guest sees a confirmed booking with a total of "2.850.000 ₫"
    And exactly 1 booking is stored for the guest

  @BOOK-02
  Scenario: Nothing is booked before the guest confirms
    When the guest enters a stay of 2 nights starting in 30 days
    Then the review shows a total of "1.900.000 ₫"
    And no booking request has been sent for the guest

  @BOOK-03
  Scenario: Editing the stay before confirming recalculates the total
    When the guest enters a stay of 2 nights starting in 30 days
    And the guest goes back and changes the stay to 1 night
    Then the review shows a total of "950.000 ₫"
    When the guest confirms the booking
    Then the guest sees a confirmed booking with a total of "950.000 ₫"

  @BOOK-04
  Scenario Outline: Invalid <field> stops the guest before the review
    When the guest enters "<value>" as the <field> and valid details elsewhere
    Then the guest sees the error "<error>" on the <field>
    And no booking request has been sent for the guest

    Examples:
      | field          | value             | error                                     |
      | check-in date  | yesterday         | Ngày nhận phòng không được trước hôm nay. |
      | check-out date | the check-in date | Ngày trả phòng phải sau ngày nhận phòng.  |
      | guest name     |                   | Nhập họ tên khách.                        |
      | guest email    | not-an-email      | Email không hợp lệ.                       |

  @BOOK-05
  Scenario: Retrying after a lost response does not book twice
    Given the server will process the guest's next booking but the response will be lost
    When the guest enters a stay of 2 nights starting in 30 days
    And the guest confirms the booking
    Then the guest sees the booking error "Không kết nối được tới máy chủ TravelMate"
    When the guest confirms the booking
    Then the guest sees a confirmed booking with a total of "1.900.000 ₫"
    And exactly 1 booking is stored for the guest

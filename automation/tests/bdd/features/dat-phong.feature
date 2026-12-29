Feature: Đặt phòng khách sạn
  Là khách du lịch, tôi muốn tìm khách sạn, xem chi tiết rồi đặt phòng,
  để có chỗ ở cho chuyến đi.

  Scenario: Search → Details → Booking → Confirmation
    Given khách đang ở trang chủ
    When khách tìm khách sạn ở "Đà Nẵng" với giá tối đa 1000000
    Then khách thấy danh sách "Han River, Sea View"
    When khách mở khách sạn "Sea View"
    Then khách thấy trang chi tiết của "Sea View"
    When khách bấm Đặt phòng
    And khách nhập ngày ở từ "2099-02-27" đến "2099-03-02" và thông tin cá nhân
    Then khách thấy tổng tiền "2.850.000 ₫" để kiểm tra lại
    When khách xác nhận đặt phòng
    Then khách thấy thông báo đặt phòng thành công
    And booking ở "Sea View" có trạng thái "Đã xác nhận" và tổng tiền "2.850.000 ₫"

-- Fake data. Safe to run again: existing rows are updated, not duplicated.
insert into public.hotels
  (id, name, city, address, description, price_per_night, rating, amenities)
values
  ('HT-001', 'Sea View', 'Đà Nẵng', '12 Võ Nguyên Giáp, Sơn Trà', 'Khách sạn sát biển Mỹ Khê, phòng có ban công nhìn ra biển.', 950000, 4.5, '{wifi,pool,breakfast}'),
  ('HT-002', 'Han River', 'Đà Nẵng', '88 Bạch Đằng, Hải Châu', 'Bên bờ sông Hàn, đi bộ tới cầu Rồng.', 780000, 4.2, '{wifi,breakfast}'),
  ('HT-003', 'Dragon Bridge Hotel', 'Đà Nẵng', '5 Trần Hưng Đạo, Sơn Trà', 'Khách sạn cao tầng có hồ bơi trên sân thượng.', 1650000, 4.7, '{wifi,pool,gym,breakfast,parking}'),
  ('HT-004', 'Old Quarter Inn', 'Hà Nội', '21 Hàng Bạc, Hoàn Kiếm', 'Nhà nghỉ nhỏ giữa phố cổ.', 550000, 4.0, '{wifi}'),
  ('HT-005', 'West Lake Retreat', 'Hà Nội', '60 Quảng An, Tây Hồ', 'Yên tĩnh, nhìn ra Hồ Tây.', 1800000, 4.6, '{wifi,pool,gym,breakfast}'),
  ('HT-006', 'Saigon Central', 'TP. Hồ Chí Minh', '45 Lê Lợi, Quận 1', 'Ngay trung tâm, gần chợ Bến Thành.', 1250000, 4.3, '{wifi,gym,breakfast}'),
  ('HT-007', 'Backpacker Bui Vien', 'TP. Hồ Chí Minh', '102 Bùi Viện, Quận 1', 'Giá rẻ cho khách du lịch bụi.', 320000, 3.7, '{wifi}'),
  ('HT-008', 'Lantern House', 'Hội An', '33 Nguyễn Thái Học, Minh An', 'Nhà cổ cải tạo, cách chùa Cầu 5 phút đi bộ.', 890000, 4.8, '{wifi,breakfast,bicycle}'),
  ('HT-009', 'Pine Hill', 'Đà Lạt', '7 Trần Phú, Phường 3', 'Trên đồi thông, có lò sưởi.', 720000, 4.4, '{wifi,parking,breakfast}'),
  ('HT-010', 'Pearl Beach Resort', 'Phú Quốc', 'Bãi Trường, Dương Tơ', 'Resort có bãi biển riêng.', 2900000, 4.9, '{wifi,pool,gym,spa,breakfast,parking}')
on conflict (id) do update set
  name = excluded.name,
  city = excluded.city,
  address = excluded.address,
  description = excluded.description,
  price_per_night = excluded.price_per_night,
  rating = excluded.rating,
  amenities = excluded.amenities;

-- Two bookings in Đà Nẵng for the same guest, so "cancel my Đà Nẵng booking" is
-- ambiguous on purpose. Existing bookings are left alone when this runs again.
insert into public.bookings
  (id, hotel_id, guest_name, guest_email, check_in, check_out, price_per_night, status, cancelled_at)
values
  ('BK-101', 'HT-001', 'Nguyễn Văn An', 'an@example.com', current_date + 14, current_date + 16, 950000, 'CONFIRMED', null),
  ('BK-102', 'HT-002', 'Nguyễn Văn An', 'an@example.com', current_date + 30, current_date + 33, 780000, 'CONFIRMED', null),
  ('BK-103', 'HT-004', 'Trần Thị Bình', 'binh@example.com', current_date + 7, current_date + 8, 550000, 'CONFIRMED', null),
  ('BK-104', 'HT-008', 'Lê Minh Châu', 'chau@example.com', current_date + 21, current_date + 24, 890000, 'CONFIRMED', null),
  ('BK-105', 'HT-009', 'Phạm Quốc Dũng', 'dung@example.com', current_date + 10, current_date + 12, 720000, 'CANCELLED', now())
on conflict (id) do nothing;

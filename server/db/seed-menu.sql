-- ===========================================================================
--  FRY CHICK — أسعار المنيو الأصلية (تم توليده من data/menu.json)
--  شغّله بعد schema.sql. آمن إنه يتشغّل أكتر من مرة: مش بيلمس أي سعر متعدّل.
-- ===========================================================================
begin;

insert into menu_items (id, section, name, description, price, sizes, image, badge, sort) values
  ('mozzarella-fry', 'sandwiches', 'موتزريلا فراى', 'ساندوتش دجاج مع أصابع موتزريلا، تركي مدخن، صوص شيدر، وصوص فرايد تشيكن، مع موتزريلا سايحة', null, '{"L":185,"XL":225,"XXL":260}'::jsonb, 'pics/p-fries2.webp', '٣ أحجام', 0),
  ('doritos-fry', 'sandwiches', 'دريتوس فراى', 'ساندوتش دجاج مع دوريتوس، بيف مدخن، صوص شيدر، وصوص فرايد تشيكن', null, '{"L":175,"XL":215,"XXL":250}'::jsonb, null, null, 1),
  ('classic-ranch', 'sandwiches', 'كلاسيك رانش', 'ساندوتش دجاج مع صوص الرانش والخس، المايونيز، وتركي مدخن', null, '{"L":165,"XL":210,"XXL":245}'::jsonb, null, null, 2),
  ('old-school', 'sandwiches', 'أولد سكول', 'ساندوتش دجاج استربس مع الخس، المايونيز، صوص فراى تشيك، وجبن الشيدر', null, '{"L":155,"XL":195,"XXL":235}'::jsonb, null, null, 3),
  ('wrap-chicken', 'wraps', 'راب تشيكن', 'قطع استربس ملفوفة في خبز التورتيلا مع صوص الشيدر وصوص فراى تشيكن والخس', 145, null, 'pics/p-wrap.webp', null, 100),
  ('wrap-ranch', 'wraps', 'راب رانش', 'قطع دجاج استربس ملفوفة في خبز التورتيلا مع الخس، صوص الرانش، والمايونيز', 145, null, 'pics/p-wrap.webp', null, 101),
  ('wrap-potato-mozzaranch', 'wraps', 'راب بطاطس موتزارانش', 'بطاطس ملفوفة في خبز التورتيلا مع الخس، صوص الرانش، والمايونيز', 115, null, 'pics/p-wrap.webp', null, 102),
  ('wrap-potato', 'wraps', 'راب بطاطس', 'بطاطس داخل خبز التورتيلا مع الخس، صوص فرايد تشيكن، وجبن الشيدر', 95, null, 'pics/p-wrap.webp', null, 103),
  ('chicken-strips-sandwich', 'wraps', 'تشيكن استربس', 'قطع استربس في خبز الفرنساوي مع صوص الشيدر وصوص فراى تشيكن والخس', 150, null, 'pics/p-strips3.webp', null, 104),
  ('rocket', 'monsters', 'الصاروخ نص متر', 'نص متر من الدجاج المقرمش مع صوص الشيدر، صوص فراى تشيك، التركي، البيف، الخس والمايونيز', 335, null, 'pics/p-hero.webp', 'الأكثر طلبًا', 200),
  ('magnum', 'monsters', 'الماجنم', 'ساندوتش دجاج ضخم مع الخس، جبن شيدر، مايونيز، وتركي مدخن', 325, null, 'pics/p-magnum.webp', null, 201),
  ('bomb', 'monsters', 'القنبلة', 'ساندوتش دجاج مع بطاطس مقلية، مغطى بالكامل بصوص الشيدر وصوص فرايد تشيكن والباربكيو، مع بيف مدخن وموزاريلا', 295, null, 'pics/p-bomb.webp', null, 202),
  ('dynamite-box', 'monsters', 'بوكس الديناميت', '٣ ساندوتشات ديناميت (اختيار من رانش / دورتوس) + فراى تشيك مع البطاطس + صوص من اختيارك', 290, null, 'pics/p-box.webp', null, 203),
  ('frychick-dynamite', 'monsters', 'فراي تشيك ديناميت', 'ساندوتش دجاج مقرمش مع الخس، المايونيز، صوص فراى تشيك، وصوص الشيدر', 95, null, null, null, 204),
  ('doritos-dynamite', 'monsters', 'دوريتوس ديناميت', 'ساندوتش دجاج مقرمش مع دوريتوس، الخس، المايونيز، وصوص الشيدر', 95, null, null, null, 205),
  ('classic-ranch-dynamite', 'monsters', 'كلاسيك رانش ديناميت', 'ساندوتش دجاج مقرمش مع الخس، المايونيز، وصوص الرانش', 95, null, null, null, 206),
  ('meal-2pc', 'meals', 'وجبة ٢ قطعة بروست', 'قطعة ورك دجاج مقلي (فخد + دبوس)، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو', 175, null, 'pics/p-meal2.webp', null, 300),
  ('meal-frychick', 'meals', 'وجبة فراي تشيك', '٤ قطع دجاج مقلي (نصف دجاجة)، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو', 265, null, 'pics/p-meal4.webp', null, 301),
  ('meal-family', 'meals', 'وجبة عائلي', '٨ قطع دجاج مقلي (دجاجة كاملة)، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو', 495, null, 'pics/p-meal8.webp', null, 302),
  ('meal-strips', 'meals', 'وجبة فراي تشيك ستربس', '٣ قطع دجاج استربس، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو', 165, null, 'pics/p-strips3.webp', null, 303),
  ('meal-family-strips', 'meals', 'وجبة استربس عائلي', '٩ قطع دجاج استربس، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو', 395, null, 'pics/p-strips9.webp', null, 304),
  ('meal-kids', 'meals', 'وجبة أطفال', 'قطعة واحدة دجاج استربس، تُقدم مع البطاطس المقلية، الخبز، عصير، وكاتشب', 115, null, 'pics/p-kids.webp', null, 305),
  ('fries', 'sides', 'بطاطس', null, 40, null, 'pics/p-fries.webp', null, 400),
  ('fries-cheddar', 'sides', 'بطاطس شيدر', null, 75, null, 'pics/p-fries.webp', null, 401),
  ('fries-frychick', 'sides', 'بطاطس فراى تشيك', 'بطاطس مقلية مغطاة بصوص الشيدر، صوص فراى تشيك، وصوص الرانش والتركي المدخن', 125, null, 'pics/p-fries.webp', null, 402),
  ('fries-chicken-ranch', 'sides', 'بطاطس تشيكن رانش', 'بطاطس مقلية مغطاة بصوص الشيدر، صوص الرانش والتركي المدخن', 135, null, 'pics/p-fries.webp', null, 403),
  ('fries-doritos', 'sides', 'بطاطس دوريتوس', 'بطاطس مقلية مغطاة بدوريتوس، صوص جبنة الشيدر، صوص فراى تشيك، وبيف مدخن', 95, null, 'pics/p-fries.webp', null, 404),
  ('mozzarella-sticks', 'sides', 'أصابع موزاريلا', '٤ أصابع موزاريلا تُقدم مع صوص فراى تشيك', 85, null, null, null, 405),
  ('rizzo-cheddar', 'rizzo', 'ريزو شيدر', 'أرز ريزو مع استربس دجاج مقرمش وصوص الشيدر', 145, null, null, null, 500),
  ('rizzo-ranch', 'rizzo', 'ريزو رانش', 'أرز ريزو مع استربس دجاج مقرمش وصوص رانش', 145, null, null, null, 501),
  ('rizzo-bbq', 'rizzo', 'ريزو باربيكيو', 'أرز ريزو مع استربس دجاج مقرمش وصوص باربيكيو مدخن', 145, null, null, null, 502),
  ('rizzo-fire', 'rizzo', 'ريزو فاير', 'أرز ريزو مع استربس دجاج مقرمش وصوص الفاير الحار', 145, null, null, null, 503),
  ('sauce-cheddar', 'sauces', 'صوص شيدر', null, 45, null, null, null, 600),
  ('sauce-frychick', 'sauces', 'صوص فراى تشيك', null, 40, null, null, null, 601),
  ('sauce-fire', 'sauces', 'صوص فاير', null, 35, null, null, null, 602),
  ('sauce-ranch', 'sauces', 'صوص رانش', null, 45, null, null, null, 603),
  ('sauce-bbq', 'sauces', 'صوص باربيكيو', null, 35, null, null, null, 604),
  ('cola', 'drinks', 'كولا', null, 25, null, null, null, 700),
  ('water-small', 'drinks', 'مياه صغيرة', null, 15, null, null, null, 701),
  ('water-large', 'drinks', 'مياه كبيرة', null, 25, null, null, null, 702),
  ('cola-liter', 'drinks', 'كولا لتر', null, 55, null, null, null, 703),
  ('juice', 'drinks', 'عصير', null, 20, null, null, null, 704)
on conflict (id) do nothing;

insert into menu_extras (id, name, price, sort) values
  ('x-cheddar', 'صوص شيدر زيادة', 45, 0),
  ('x-frychick', 'صوص فراى تشيك زيادة', 40, 1),
  ('x-fire', 'صوص فاير', 35, 2),
  ('x-ranch', 'صوص رانش زيادة', 45, 3),
  ('x-bbq', 'صوص باربيكيو', 35, 4),
  ('x-fries', 'بطاطس', 40, 5),
  ('x-mozz', 'أصابع موزاريلا (٤)', 85, 6)
on conflict (id) do nothing;

commit;

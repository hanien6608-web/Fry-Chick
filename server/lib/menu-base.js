/* تم توليده من data/menu.json — متعدّلوش بإيدك.
   لتحديثه: node server/scripts/gen-menu.mjs */
export const MENU_BASE = {
  "brand": {
    "name": "فراي تشيك",
    "nameEn": "FRYCHICK",
    "tagline": null,
    "phones": [
      "01093913378",
      "01033494641"
    ],
    "address": "المقطم – أول شارع ٩، قبل بنزينة شل أوت، أمام كمبوند جولدن جيتس",
    "hours": [
      {
        "days": "السبت – الأربع",
        "time": "٢:٣٠ م – ٢:٣٠ ص"
      },
      {
        "days": "الخميس والجمعة",
        "time": "٢:٣٠ م – ٣:٣٠ ص"
      }
    ],
    "mapsUrl": "https://www.google.com/maps/search/?api=1&query=%D8%B4%D8%A7%D8%B1%D8%B9%209%20%D8%A7%D9%84%D9%85%D9%82%D8%B7%D9%85%20%D9%82%D8%A8%D9%84%20%D8%A8%D9%86%D8%B2%D9%8A%D9%86%D8%A9%20%D8%B4%D9%84%20%D8%A7%D9%88%D8%AA"
  },
  "items": [
    {
      "id": "mozzarella-fry",
      "section": "sandwiches",
      "name": "موتزريلا فراى",
      "description": "ساندوتش دجاج مع أصابع موتزريلا، تركي مدخن، صوص شيدر، وصوص فرايد تشيكن، مع موتزريلا سايحة",
      "price": null,
      "sizes": {
        "L": 185,
        "XL": 225,
        "XXL": 260
      },
      "image": "pics/p-fries2.webp",
      "badge": "٣ أحجام",
      "sort": 0
    },
    {
      "id": "doritos-fry",
      "section": "sandwiches",
      "name": "دريتوس فراى",
      "description": "ساندوتش دجاج مع دوريتوس، بيف مدخن، صوص شيدر، وصوص فرايد تشيكن",
      "price": null,
      "sizes": {
        "L": 175,
        "XL": 215,
        "XXL": 250
      },
      "image": null,
      "badge": null,
      "sort": 1
    },
    {
      "id": "classic-ranch",
      "section": "sandwiches",
      "name": "كلاسيك رانش",
      "description": "ساندوتش دجاج مع صوص الرانش والخس، المايونيز، وتركي مدخن",
      "price": null,
      "sizes": {
        "L": 165,
        "XL": 210,
        "XXL": 245
      },
      "image": null,
      "badge": null,
      "sort": 2
    },
    {
      "id": "old-school",
      "section": "sandwiches",
      "name": "أولد سكول",
      "description": "ساندوتش دجاج استربس مع الخس، المايونيز، صوص فراى تشيك، وجبن الشيدر",
      "price": null,
      "sizes": {
        "L": 155,
        "XL": 195,
        "XXL": 235
      },
      "image": null,
      "badge": null,
      "sort": 3
    },
    {
      "id": "wrap-chicken",
      "section": "wraps",
      "name": "راب تشيكن",
      "description": "قطع استربس ملفوفة في خبز التورتيلا مع صوص الشيدر وصوص فراى تشيكن والخس",
      "price": 145,
      "sizes": null,
      "image": "pics/p-wrap.webp",
      "badge": null,
      "sort": 100
    },
    {
      "id": "wrap-ranch",
      "section": "wraps",
      "name": "راب رانش",
      "description": "قطع دجاج استربس ملفوفة في خبز التورتيلا مع الخس، صوص الرانش، والمايونيز",
      "price": 145,
      "sizes": null,
      "image": "pics/p-wrap.webp",
      "badge": null,
      "sort": 101
    },
    {
      "id": "wrap-potato-mozzaranch",
      "section": "wraps",
      "name": "راب بطاطس موتزارانش",
      "description": "بطاطس ملفوفة في خبز التورتيلا مع الخس، صوص الرانش، والمايونيز",
      "price": 115,
      "sizes": null,
      "image": "pics/p-wrap.webp",
      "badge": null,
      "sort": 102
    },
    {
      "id": "wrap-potato",
      "section": "wraps",
      "name": "راب بطاطس",
      "description": "بطاطس داخل خبز التورتيلا مع الخس، صوص فرايد تشيكن، وجبن الشيدر",
      "price": 95,
      "sizes": null,
      "image": "pics/p-wrap.webp",
      "badge": null,
      "sort": 103
    },
    {
      "id": "chicken-strips-sandwich",
      "section": "wraps",
      "name": "تشيكن استربس",
      "description": "قطع استربس في خبز الفرنساوي مع صوص الشيدر وصوص فراى تشيكن والخس",
      "price": 150,
      "sizes": null,
      "image": "pics/p-strips3.webp",
      "badge": null,
      "sort": 104
    },
    {
      "id": "rocket",
      "section": "monsters",
      "name": "الصاروخ نص متر",
      "description": "نص متر من الدجاج المقرمش مع صوص الشيدر، صوص فراى تشيك، التركي، البيف، الخس والمايونيز",
      "price": 335,
      "sizes": null,
      "image": "pics/p-hero.webp",
      "badge": "الأكثر طلبًا",
      "sort": 200
    },
    {
      "id": "magnum",
      "section": "monsters",
      "name": "الماجنم",
      "description": "ساندوتش دجاج ضخم مع الخس، جبن شيدر، مايونيز، وتركي مدخن",
      "price": 325,
      "sizes": null,
      "image": "pics/p-magnum.webp",
      "badge": null,
      "sort": 201
    },
    {
      "id": "bomb",
      "section": "monsters",
      "name": "القنبلة",
      "description": "ساندوتش دجاج مع بطاطس مقلية، مغطى بالكامل بصوص الشيدر وصوص فرايد تشيكن والباربكيو، مع بيف مدخن وموزاريلا",
      "price": 295,
      "sizes": null,
      "image": "pics/p-bomb.webp",
      "badge": null,
      "sort": 202
    },
    {
      "id": "dynamite-box",
      "section": "monsters",
      "name": "بوكس الديناميت",
      "description": "٣ ساندوتشات ديناميت (اختيار من رانش / دورتوس) + فراى تشيك مع البطاطس + صوص من اختيارك",
      "price": 290,
      "sizes": null,
      "image": "pics/p-box.webp",
      "badge": null,
      "sort": 203
    },
    {
      "id": "frychick-dynamite",
      "section": "monsters",
      "name": "فراي تشيك ديناميت",
      "description": "ساندوتش دجاج مقرمش مع الخس، المايونيز، صوص فراى تشيك، وصوص الشيدر",
      "price": 95,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 204
    },
    {
      "id": "doritos-dynamite",
      "section": "monsters",
      "name": "دوريتوس ديناميت",
      "description": "ساندوتش دجاج مقرمش مع دوريتوس، الخس، المايونيز، وصوص الشيدر",
      "price": 95,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 205
    },
    {
      "id": "classic-ranch-dynamite",
      "section": "monsters",
      "name": "كلاسيك رانش ديناميت",
      "description": "ساندوتش دجاج مقرمش مع الخس، المايونيز، وصوص الرانش",
      "price": 95,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 206
    },
    {
      "id": "meal-2pc",
      "section": "meals",
      "name": "وجبة ٢ قطعة بروست",
      "description": "قطعة ورك دجاج مقلي (فخد + دبوس)، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو",
      "price": 175,
      "sizes": null,
      "image": "pics/p-meal2.webp",
      "badge": null,
      "sort": 300
    },
    {
      "id": "meal-frychick",
      "section": "meals",
      "name": "وجبة فراي تشيك",
      "description": "٤ قطع دجاج مقلي (نصف دجاجة)، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو",
      "price": 265,
      "sizes": null,
      "image": "pics/p-meal4.webp",
      "badge": null,
      "sort": 301
    },
    {
      "id": "meal-family",
      "section": "meals",
      "name": "وجبة عائلي",
      "description": "٨ قطع دجاج مقلي (دجاجة كاملة)، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو",
      "price": 495,
      "sizes": null,
      "image": "pics/p-meal8.webp",
      "badge": null,
      "sort": 302
    },
    {
      "id": "meal-strips",
      "section": "meals",
      "name": "وجبة فراي تشيك ستربس",
      "description": "٣ قطع دجاج استربس، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو",
      "price": 165,
      "sizes": null,
      "image": "pics/p-strips3.webp",
      "badge": null,
      "sort": 303
    },
    {
      "id": "meal-family-strips",
      "section": "meals",
      "name": "وجبة استربس عائلي",
      "description": "٩ قطع دجاج استربس، تُقدم مع البطاطس المقلية، الخبز، وسلطة الكولسلو",
      "price": 395,
      "sizes": null,
      "image": "pics/p-strips9.webp",
      "badge": null,
      "sort": 304
    },
    {
      "id": "meal-kids",
      "section": "meals",
      "name": "وجبة أطفال",
      "description": "قطعة واحدة دجاج استربس، تُقدم مع البطاطس المقلية، الخبز، عصير، وكاتشب",
      "price": 115,
      "sizes": null,
      "image": "pics/p-kids.webp",
      "badge": null,
      "sort": 305
    },
    {
      "id": "fries",
      "section": "sides",
      "name": "بطاطس",
      "description": null,
      "price": 40,
      "sizes": null,
      "image": "pics/p-fries.webp",
      "badge": null,
      "sort": 400
    },
    {
      "id": "fries-cheddar",
      "section": "sides",
      "name": "بطاطس شيدر",
      "description": null,
      "price": 75,
      "sizes": null,
      "image": "pics/p-fries.webp",
      "badge": null,
      "sort": 401
    },
    {
      "id": "fries-frychick",
      "section": "sides",
      "name": "بطاطس فراى تشيك",
      "description": "بطاطس مقلية مغطاة بصوص الشيدر، صوص فراى تشيك، وصوص الرانش والتركي المدخن",
      "price": 125,
      "sizes": null,
      "image": "pics/p-fries.webp",
      "badge": null,
      "sort": 402
    },
    {
      "id": "fries-chicken-ranch",
      "section": "sides",
      "name": "بطاطس تشيكن رانش",
      "description": "بطاطس مقلية مغطاة بصوص الشيدر، صوص الرانش والتركي المدخن",
      "price": 135,
      "sizes": null,
      "image": "pics/p-fries.webp",
      "badge": null,
      "sort": 403
    },
    {
      "id": "fries-doritos",
      "section": "sides",
      "name": "بطاطس دوريتوس",
      "description": "بطاطس مقلية مغطاة بدوريتوس، صوص جبنة الشيدر، صوص فراى تشيك، وبيف مدخن",
      "price": 95,
      "sizes": null,
      "image": "pics/p-fries.webp",
      "badge": null,
      "sort": 404
    },
    {
      "id": "mozzarella-sticks",
      "section": "sides",
      "name": "أصابع موزاريلا",
      "description": "٤ أصابع موزاريلا تُقدم مع صوص فراى تشيك",
      "price": 85,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 405
    },
    {
      "id": "rizzo-cheddar",
      "section": "rizzo",
      "name": "ريزو شيدر",
      "description": "أرز ريزو مع استربس دجاج مقرمش وصوص الشيدر",
      "price": 145,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 500
    },
    {
      "id": "rizzo-ranch",
      "section": "rizzo",
      "name": "ريزو رانش",
      "description": "أرز ريزو مع استربس دجاج مقرمش وصوص رانش",
      "price": 145,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 501
    },
    {
      "id": "rizzo-bbq",
      "section": "rizzo",
      "name": "ريزو باربيكيو",
      "description": "أرز ريزو مع استربس دجاج مقرمش وصوص باربيكيو مدخن",
      "price": 145,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 502
    },
    {
      "id": "rizzo-fire",
      "section": "rizzo",
      "name": "ريزو فاير",
      "description": "أرز ريزو مع استربس دجاج مقرمش وصوص الفاير الحار",
      "price": 145,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 503
    },
    {
      "id": "sauce-cheddar",
      "section": "sauces",
      "name": "صوص شيدر",
      "description": null,
      "price": 45,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 600
    },
    {
      "id": "sauce-frychick",
      "section": "sauces",
      "name": "صوص فراى تشيك",
      "description": null,
      "price": 40,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 601
    },
    {
      "id": "sauce-fire",
      "section": "sauces",
      "name": "صوص فاير",
      "description": null,
      "price": 35,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 602
    },
    {
      "id": "sauce-ranch",
      "section": "sauces",
      "name": "صوص رانش",
      "description": null,
      "price": 45,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 603
    },
    {
      "id": "sauce-bbq",
      "section": "sauces",
      "name": "صوص باربيكيو",
      "description": null,
      "price": 35,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 604
    },
    {
      "id": "cola",
      "section": "drinks",
      "name": "كولا",
      "description": null,
      "price": 25,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 700
    },
    {
      "id": "water-small",
      "section": "drinks",
      "name": "مياه صغيرة",
      "description": null,
      "price": 15,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 701
    },
    {
      "id": "water-large",
      "section": "drinks",
      "name": "مياه كبيرة",
      "description": null,
      "price": 25,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 702
    },
    {
      "id": "cola-liter",
      "section": "drinks",
      "name": "كولا لتر",
      "description": null,
      "price": 55,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 703
    },
    {
      "id": "juice",
      "section": "drinks",
      "name": "عصير",
      "description": null,
      "price": 20,
      "sizes": null,
      "image": null,
      "badge": null,
      "sort": 704
    }
  ],
  "extras": [
    {
      "id": "x-cheddar",
      "name": "صوص شيدر زيادة",
      "price": 45,
      "sort": 0
    },
    {
      "id": "x-frychick",
      "name": "صوص فراى تشيك زيادة",
      "price": 40,
      "sort": 1
    },
    {
      "id": "x-fire",
      "name": "صوص فاير",
      "price": 35,
      "sort": 2
    },
    {
      "id": "x-ranch",
      "name": "صوص رانش زيادة",
      "price": 45,
      "sort": 3
    },
    {
      "id": "x-bbq",
      "name": "صوص باربيكيو",
      "price": 35,
      "sort": 4
    },
    {
      "id": "x-fries",
      "name": "بطاطس",
      "price": 40,
      "sort": 5
    },
    {
      "id": "x-mozz",
      "name": "أصابع موزاريلا (٤)",
      "price": 85,
      "sort": 6
    }
  ]
};

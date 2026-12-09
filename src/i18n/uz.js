export default {
  common: {
    brandSub: 'Medical Centre',
    from: 'dan', currency: 'so‘m', onRequest: 'Aniqlashtiriladi',
    street: 'Buxoro shoh ko‘chasi, 21A', city: 'Kogon', region: 'Buxoro viloyati',
    addressShort: 'Buxoro shoh ko‘chasi, 21A, Kogon',
    addressFull: 'Buxoro shoh ko‘chasi, 21A, Kogon shahri, Buxoro viloyati',
    hours: '24/7 — kecha-yu kunduz, dam olish kunlarisiz', hoursShort: '24/7',
    book: 'Yozilish', bookLong: 'Qabulga yozilish', bookConsult: 'Konsultatsiyaga yozilish',
    call: 'Qo‘ng‘iroq qilish', telegram: 'Telegram', whatsapp: 'WhatsApp', write: 'Yozish',
    play: 'Videoni ko‘rish', pause: 'Pauza',
    more: 'Batafsil', all: 'Barchasini ko‘rish', back: 'Orqaga', menu: 'Menyu', close: 'Yopish',
    language: 'Til', chooseLanguage: 'Tilni tanlang', phone: 'Telefon', address: 'Manzil', schedule: 'Ish vaqti',
    soon: 'Tayyorlanmoqda', open24: 'Hozir ochiq', askPrice: 'Narxni so‘rash', toTop: 'Yuqoriga'
  },

  nav: {
    home: 'Bosh sahifa', about: 'Klinika haqida', services: 'Xizmatlar', prices: 'Narxlar',
    doctors: 'Shifokorlar', reviews: 'Sharhlar', patients: 'Bemorlarga', contacts: 'Aloqa',
    privacy: 'Maxfiylik siyosati', terms: 'Xizmat ko‘rsatish qoidalari'
  },

  home: {
    hero: {
      badge: 'Kogondagi stomatologiya · Buxoro viloyati',
      titleA: 'Har kuni',
      titleB: 'tabassumingiz',
      titleC: 'haqida g‘amxo‘rlik',
      lead: 'Zamonaviy davolash, halol yondashuv hamda kattalar va bolalar uchun qulaylik.',
      facts: [
        { t: '24/7', d: 'Kecha-yu kunduz qabul, dam olish kunlarisiz' },
        { t: 'Kogon, Buxoro shoh ko‘chasi, 21A', d: 'Shahar markaziga yaqin' },
        { t: '{phone}', d: 'Administrator aloqada' }
      ],
      stats: [
        { t: '24/7', d: 'Kecha-yu kunduz qabul, dam olish kunlarisiz' },
        { t: '30+', d: 'Malakali shifokor va tajribali mutaxassislar' },
        { t: '11K+', d: 'Xursand bemorlar va ishonchli natijalar' }
      ],
      floatA: { b: 'Kecha-yu kunduz', s: 'Haftaning 7 kuni, 24 soat qabul' },
      floatB: { b: 'Tushunarli reja', s: 'Narxni davolashdan oldin kelishamiz' },
      floatC: { b: 'Sterillik', s: 'Qabulning har bosqichida nazorat' },
      videoLabel: 'Klinika haqida video',
      scroll: 'Pastga suring'
    },
    trust: [
      { t: '24/7', d: 'Kecha-yu kunduz qabul — tunda ham murojaat qilish mumkin' },
      { t: 'Zamonaviy stomatologiya', d: 'Tashxis, davolash va profilaktika bir joyda' },
      { t: 'Mutaxassislar jamoasi', d: 'Terapiya, jarrohlik, ortodontiya, bolalar qabuli' },
      { t: 'Qulay yozilish', d: 'Telegram, WhatsApp, telefon yoki saytdagi shakl' }
    ],
    services: {
      eyebrow: 'Yo‘nalishlar',
      title: 'Klinika xizmatlari',
      lead: 'Sakkizta asosiy yo‘nalish. Har biri uchun davolash bosqichlari va savollarga javoblar bilan alohida sahifa mavjud.',
      cta: 'Barcha xizmatlar va bosqichlar'
    },
    about: {
      eyebrow: 'Klinika haqida',
      title: 'Tushuntirib beradigan klinika',
      lead: 'UMID Medical Centre — Kogon shahridagi stomatologiya klinikasi. Profilaktika va karies davolashdan tortib implantatsiya, protezlash va ortodontiyagacha yordam beramiz.',
      points: [
        { t: 'Avval tashxis, keyin davolash', d: 'Shifokor og‘iz bo‘shlig‘ini ko‘rikdan o‘tkazadi, zarur bo‘lsa rentgen tayinlaydi va shundan keyin variantlarni taklif qiladi.' },
        { t: 'Davolash rejasi — ishdan oldin', d: 'Bosqichlar, muddatlar va taxminiy narxni oldindan bilasiz.' },
        { t: 'Sterillik va tartib', d: 'Asboblarni qayta ishlash, bir martalik materiallar va har bosqichda nazorat.' },
        { t: 'Xotirjam muloqot', d: 'Oddiy so‘zlar bilan tushuntiramiz, savollarga javob beramiz va qaror qabul qilishga shoshirmaymiz.' }
      ],
      cta: 'Klinika haqida batafsil'
    },
    process: {
      eyebrow: 'Bu qanday ishlaydi',
      title: 'Bemor yo‘li — yozilishdan tavsiyalargacha',
      lead: 'Yettita tushunarli qadam. Hozir nima bo‘layotganini va keyin nima bo‘lishini doim bilasiz.'
    },
    prices: {
      eyebrow: 'Narx',
      title: 'Narxlar davolashdan oldin aniq bo‘ladi',
      lead: 'Asosiy yo‘nalishlar bo‘yicha taxminiy narxlarni ko‘rsatamiz, yakuniy summani esa ko‘rik va tashxisdan so‘ng aytamiz.',
      cta: 'To‘liq narxlarni ochish'
    },
    doctors: {
      eyebrow: 'Jamoa',
      title: 'Klinika shifokorlari',
      lead: 'Mutaxassislar kartochkalari: ma’lumoti, ish yo‘nalishlari va muloqot tillari.',
      cta: 'Barcha shifokorlar'
    },
    reviews: {
      eyebrow: 'Sharhlar',
      title: 'Bemorlar nima deydi',
      lead: 'Biz faqat tashqi platformalardagi haqiqiy sharhlarni joylaymiz — o‘ylab topilgan hikoyalarsiz.'
    },
    faq: {
      eyebrow: 'Ko‘p beriladigan savollar',
      title: 'Eng muhimi qisqacha',
      lead: 'Administratorga telefon orqali eng ko‘p beriladigan savollarga javoblar.',
      cta: 'Barcha savollar va tashrifga tayyorgarlik'
    },
    tech: {
      eyebrow: 'Texnologiyalar',
      title: 'Ishonch bildiriladigan texnologiyalar',
      lead: 'Qulay muhitda zamonaviy diagnostika va davolash — shoshilmasdan va ortiqcha muolajalarsiz.',
      badge: { b: 'Jihozlar ro‘yxati aniqlanmoqda', s: 'Faqat kabinetda haqiqatan bor narsani e’lon qilamiz' },
      items: [
        { t: 'Davolashdan oldin diagnostika', d: 'Ko‘rik, zarur bo‘lsa — tasvir. Shifokor nima uchun kerakligini tushuntiradi.' },
        { t: 'Ko‘rsatib tushuntiriladigan reja', d: 'Shifokor klinik holatni ko‘rsatadi va variantlarni siz bilan birga ko‘rib chiqadi.' },
        { t: 'Sterillik va nazorat', d: 'Har qabulda asboblar qayta ishlanadi, bir martalik materiallar ishlatiladi.' },
        { t: 'Qulay muhit', d: 'Tinch kabinet, tushunarli izohlar va shoshilmaslik.' }
      ]
    },
    why: {
      eyebrow: 'Nega UMID',
      title: 'Nega UMID Medical Centre’ni tanlashadi',
      lead: 'Qabul quriladigan oltita tamoyil — diagnostikadan bemor bilan suhbatgacha.'
    },
    booking: {
      eyebrow: 'Yozilish',
      title: 'Qulay yozilish',
      lead: 'Ariza qoldiring — administrator qo‘ng‘iroq qiladi, qulay vaqtni aniqlaydi va savollarga javob beradi.',
      tgNote: 'Messenjerda javob beramiz',
      waNote: 'Istalgan vaqtda yozing',
      formNote: 'Vaqtni tasdiqlash uchun administrator siz bilan bog‘lanadi.'
    },
    contacts: {
      eyebrow: 'Kontaktlar',
      title: 'Bizni qanday topish mumkin',
      lead: 'Klinika kecha-yu kunduz ishlaydi. Kelavering yoki yozing — yo‘lni tushuntiramiz.'
    },
    cta: {
      title: 'O‘zingizga qulay vaqtda qabulga yoziling',
      lead: 'Ariza qoldiring — administrator qo‘ng‘iroq qilib, qulay vaqtni aniqlaydi va savollarga javob beradi. Telegram yoki WhatsAppga yozsangiz ham bo‘ladi.',
      note: 'Kecha-yu kunduz, dam olish kunlarisiz'
    }
  },

  process: {
    booking: { t: 'Yozilish', d: 'Qo‘ng‘iroq, messenjer yoki saytdagi shakl' },
    consult: { t: 'Konsultatsiya', d: 'Ko‘rik va shikoyatlarni muhokama qilish' },
    diagnostics: { t: 'Tashxis', d: 'Zarur bo‘lsa rentgen surati' },
    plan: { t: 'Davolash rejasi', d: 'Variantlar, bosqichlar va muddatlar' },
    cost: { t: 'Narxni kelishish', d: 'Qarorni shoshilmasdan qabul qilasiz' },
    treatment: { t: 'Davolash', d: 'Kelishilgan reja bo‘yicha ish' },
    aftercare: { t: 'Tavsiyalar', d: 'Uyda parvarish va nazorat tashrifi' }
  },

  services: {
    title: 'Klinika xizmatlari',
    lead: 'Terapiya, jarrohlik, implantatsiya, protezlash, ortodontiya, bolalar stomatologiyasi va profilaktika. Davolash bosqichlari va savollarga javoblarni ko‘rish uchun yo‘nalishni tanlang.',
    labels: {
      about: 'Bu qanday xizmat', when: 'Qachon murojaat qilish kerak', how: 'Davolash qanday o‘tadi',
      stages: 'Bosqichlar', factors: 'Narx nimaga bog‘liq', who: 'Kim bajaradi',
      faq: 'Ko‘p beriladigan savollar', related: 'Shuningdek qarang', priceLabel: 'Narxi',
      whoText: 'Qabulni tegishli yo‘nalish shifokorlari olib boradi. Aniq mutaxassisni administrator klinik holat va sizning jadvalingizni hisobga olib tanlaydi.',
      priceText: 'Narx klinik holat va ish hajmiga bog‘liq. Taxminiy narxlar «Narxlar» bo‘limida, aniq summa — ko‘rikdan so‘ng.',
      seePrices: 'Narxlarni ko‘rish'
    },
    items: {
      therapy: {
        name: 'Terapiya',
        short: 'Karies, pulpit, kanallarni davolash va tishni tiklash.',
        intro: 'Terapevtik stomatologiya — bu kariesni va uning asoratlarini davolash, kanallar bilan ishlash va tish shaklini tiklash. Shifokorning vazifasi — muammoni bartaraf etib, tishning o‘z to‘qimalarini imkon qadar saqlab qolish.',
        when: ['Sovuq, issiq yoki shirinlikka sezuvchanlik', 'Qora dog‘, g‘adir-budurlik yoki ko‘rinadigan bo‘shliq', 'Chaynaganda yoki tinim bilmas og‘riq', 'Tish siniqchasi yoki eski plomba buzilgan'],
        stages: [
          { t: 'Ko‘rik va tashxis', d: 'Shifokor tish holatini baholaydi, zarur bo‘lsa rentgen qiladi.' },
          { t: 'Og‘riqsizlantirish', d: 'Ish hajmi va dorilarga chidamlilikni hisobga olib tanlanadi.' },
          { t: 'To‘qimalarni tozalash', d: 'Zararlangan to‘qimalarni olib tashlash, pulpitda — kanallarni ishlov berish.' },
          { t: 'Restavratsiya va sayqallash', d: 'Tish shaklini tiklash, tishlashni tekshirish, silliqlash.' }
        ],
        factors: ['Zararlanish chuqurligi va hajmi', 'Tishdagi kanallar soni', 'Restavratsiya materiali', 'Qo‘shimcha tashxis zarurati'],
        faq: [
          { q: 'Kariesni davolash qancha davom etadi?', a: 'Ko‘pincha bir tashrif. Kanallarni davolash kerak bo‘lsa, shifokor ishni bir necha tashrifga bo‘lishi mumkin — bu klinik holatga bog‘liq.' },
          { q: 'Tish davolash og‘riqlimi?', a: 'Davolash mahalliy og‘riqsizlantirish ostida o‘tkaziladi, uni shifokor yakka tartibda tanlaydi. Hissiyotlaringiz va hayajoningiz haqida oldindan aytishingiz mumkin — shifokor buni hisobga oladi.' },
          { q: 'Rentgen kerakmi?', a: 'Rentgen ildizlar va tish atrofidagi to‘qimalar holatini ko‘rish kerak bo‘lganda tayinlanadi. Shifokor sizning holatingizda u nima uchun zarurligini tushuntiradi.' }
        ]
      },
      implantation: {
        name: 'Implantatsiya',
        short: 'Rejalashtirish, implant o‘rnatish va implantga koronka.',
        intro: 'Implantatsiya — yo‘qolgan tishni titan implantga tayanib tiklash usuli. Ish tashxisdan boshlanadi: shifokor suyak hajmini, qo‘shni tishlar va umumiy sog‘liq holatini baholaydi.',
        when: ['Bir yoki bir necha tish yo‘q', 'Olinadigan protezni almashtirish rejalashtirilgan', 'Tishni saqlab bo‘lmaydi va olib tashlash kerak', 'Chaynash va tish qatorini tiklash istagi bor'],
        stages: [
          { t: 'Konsultatsiya va tashxis', d: 'Ko‘rik, rentgen, implantatsiya imkoniyatini baholash.' },
          { t: 'Reja va tayyorgarlik', d: 'Variantlar, muddat va narxni muhokama qilish, zarur bo‘lsa — sanatsiya.' },
          { t: 'Implant o‘rnatish', d: 'Mahalliy og‘riqsizlantirish ostida jarrohlik bosqichi.' },
          { t: 'Protezlash', d: 'Bitish davridan so‘ng — abatment va koronka o‘rnatish.' }
        ],
        factors: ['Implant tizimi va materiallar', 'Implantlar soni', 'Qo‘shimcha muolajalar zarurati', 'Implantdagi koronka turi'],
        faq: [
          { q: 'Butun jarayon qancha vaqt oladi?', a: 'Implantatsiya bir necha bosqichdan iborat va odatda vaqtga cho‘ziladi: implant o‘rnatish bilan koronka orasida bitish davri kerak. Muddatlarni shifokor tashxisdan so‘ng aytadi.' },
          { q: 'Implantni hammaga qo‘yish mumkinmi?', a: 'Implantatsiya kechiktiriladigan yoki boshqa variant tanlanadigan holatlar bor. Shuning uchun davolash konsultatsiya va tekshiruvdan boshlanadi.' },
          { q: 'Muqobil variantlar bormi?', a: 'Holatga qarab shifokor ko‘prikli konstruksiya yoki olinadigan protezni taklif qilishi mumkin. Variantlar konsultatsiyada solishtiriladi.' }
        ]
      },
      prosthetics: {
        name: 'Protezlash',
        short: 'Koronkalar, ko‘priklar, olinadigan va olinmaydigan konstruksiyalar.',
        intro: 'Protezlash o‘z to‘qimalari yetarli bo‘lmaganda tishlarning shakli va vazifasini tiklaydi. Konstruksiya klinik holat, yuklama va bemor istaklariga qarab tanlanadi.',
        when: ['Tish kuchli buzilgan va plomba yechim bo‘lmaydi', 'Bir yoki bir necha tish yo‘q', 'Eski koronkani almashtirish kerak', 'Ovqat chaynash qiyin'],
        stages: [
          { t: 'Konsultatsiya va tashxis', d: 'Tishlar va tishlash holatini baholash, variantlarni muhokama qilish.' },
          { t: 'Tayyorgarlik', d: 'Zarur bo‘lsa — davolash, tayyorlash, qolip olish yoki skanerlash.' },
          { t: 'Konstruksiyani tayyorlash', d: 'Tish-texnik laboratoriya ishi, o‘lchov.' },
          { t: 'O‘rnatish va moslashuv', d: 'Fiksatsiya, tishlash bo‘yicha tuzatish va parvarish tavsiyalari.' }
        ],
        factors: ['Konstruksiya turi', 'Material (keramika, sirkoniy, metallokeramika)', 'Tiklanadigan tishlar soni', 'Tayyorgarlik davolash hajmi'],
        faq: [
          { q: 'Koronka qancha xizmat qiladi?', a: 'Xizmat muddati materialga, gigiyenaga, tishlashga va yuklamaga bog‘liq. Shifokor muddatni uzaytiradigan parvarish qoidalarini aytib beradi.' },
          { q: 'Necha marta kelish kerak?', a: 'Odatda bir necha marta: tayyorgarlik, qolip yoki skanerlash, o‘lchov va fiksatsiya. Aniq son tanlangan konstruksiyaga bog‘liq.' },
          { q: 'Koronka yoki implant — nimani tanlash kerak?', a: 'Bu konsultatsiyada hal qilinadi: qo‘shni tishlar holati, suyak hajmi va sizning kutganlaringiz hisobga olinadi.' }
        ]
      },
      orthodontics: {
        name: 'Ortodontiya',
        short: 'Breketlar, elaynerlar va tishlashni to‘g‘rilash.',
        intro: 'Ortodontik davolash tish qatorini tekislaydi va tishlashni to‘g‘rilaydi. Bu nafaqat estetikaga, balki chaynash yuklamasining taqsimlanishi va gigiyenaga ham ta’sir qiladi.',
        when: ['Tishlar qisilgan yoki orasida bo‘shliq bor', 'Jag‘larni yopishda noqulaylik', 'Protezlash rejalashtirilgan va tayyorgarlik kerak', 'Bolaga ortodont konsultatsiyasi tavsiya etilgan'],
        stages: [
          { t: 'Ortodont konsultatsiyasi', d: 'Ko‘rik, tashxis, davolash maqsadlarini muhokama qilish.' },
          { t: 'Tashxis va reja', d: 'Rentgen, qolip yoki skanerlash, reja va muddatlarni hisoblash.' },
          { t: 'Tizimni o‘rnatish', d: 'Breketlar yoki elaynerlar taqish bo‘yicha yo‘riqnoma bilan beriladi.' },
          { t: 'Nazorat va retensiya', d: 'Rejali tashriflar, so‘ngra natijani ushlab turish uchun reteyner.' }
        ],
        factors: ['Tizim turi (metall, keramika, elaynerlar)', 'Klinik holat murakkabligi', 'Davolash muddati va tashriflar soni', 'Retensiya konstruksiyalari zarurati'],
        faq: [
          { q: 'Ortodontik davolash qancha davom etadi?', a: 'U uzoq muddatga mo‘ljallangan va boshlang‘ich holatga bog‘liq. Taxminiy muddatni shifokor tashxisdan so‘ng aytadi.' },
          { q: 'Yosh chegarasi bormi?', a: 'Ortodontik davolash katta yoshda ham mumkin. Yondashuv va tizim tanlovi farq qiladi — bu konsultatsiyada muhokama qilinadi.' },
          { q: 'Elaynerlarmi yoki breketlarmi?', a: 'Tanlov klinik holat va turmush tarziga bog‘liq. Shifokor har bir variantning imkoniyat va cheklovlarini tushuntiradi.' }
        ]
      },
      pediatric: {
        name: 'Bolalar stomatologiyasi',
        short: 'Bolalarda tishlarni davolash va profilaktika.',
        intro: 'Bolalar qabuli shunday tashkil etilganki, bola stomatologdan qo‘rqmaydi. Shifokor tanishadi, har bir harakatni oddiy so‘zlar bilan tushuntiradi va xotirjam sur’atda ishlaydi.',
        when: ['Sut tishlarida qora dog‘lar', 'Bola og‘riq yoki sezuvchanlikdan shikoyat qiladi', 'Bir necha oyda bir marta profilaktik ko‘rik', 'Tish almashinuvi qiyin kechmoqda'],
        stages: [
          { t: 'Tanishuv', d: 'Bola xonaga ko‘nikadi, shifokor nima bo‘lishini tushuntiradi.' },
          { t: 'Ko‘rik', d: 'Tishlar va tishlash holatini baholash, ota-ona bilan suhbat.' },
          { t: 'Davolash yoki profilaktika', d: 'Hajm yosh va holatga qarab tanlanadi.' },
          { t: 'Ota-onalarga tavsiyalar', d: 'Uydagi gigiyena, ovqatlanish va ko‘rik jadvali.' }
        ],
        factors: ['Bolaning yoshi va davolash hajmi', 'E’tibor talab qiladigan tishlar soni', 'Profilaktik muolajalar', 'Qo‘shimcha tashxis zarurati'],
        faq: [
          { q: 'Bolani necha yoshdan olib kelish kerak?', a: 'Birinchi tashrif odatda tanishuv xarakterida bo‘ladi va birinchi tishlar chiqqandan so‘ng o‘tkaziladi. Aniq tavsiyani shifokor ko‘rikda beradi.' },
          { q: 'Sut tishlarini davolash kerakmi?', a: 'Ha, ular chaynash, nutq va doimiy tishlarning shakllanishiga ta’sir qiladi. Davolash haqidagi qarorni shifokor ko‘rikdan so‘ng qabul qiladi.' },
          { q: 'Bola yonida bo‘lsam bo‘ladimi?', a: 'Odatda ha. Qabul formati oldindan kelishiladi — ba’zan ota-ona yonida bo‘lsa, bola xotirjamroq bo‘ladi.' }
        ]
      },
      hygiene: {
        name: 'Gigiyena',
        short: 'Professional tozalash, karash va tish toshini olib tashlash.',
        intro: 'Professional gigiyena uydagi cho‘tka olib tashlay olmaydigan narsani — karash va tish toshini tozalaydi. Bu karies va milk kasalliklarining asosiy profilaktikasi.',
        when: ['Milk chizig‘ida karash yoki tosh bor', 'Tozalashda milk qonaydi', 'Davolash, protezlash yoki oqartirishdan oldin', 'Rejali profilaktika'],
        stages: [
          { t: 'Ko‘rik', d: 'Milk holati va yotqiziqlar hajmini baholash.' },
          { t: 'Yotqiziqlarni olib tashlash', d: 'Ko‘rsatmaga ko‘ra ultratovush va/yoki Air Flow.' },
          { t: 'Sayqallash', d: 'Tish yuzasini pasta bilan ishlov berish.' },
          { t: 'Tavsiyalar', d: 'Cho‘tka, pasta va uy gigiyenasi texnikasini tanlash.' }
        ],
        factors: ['Yotqiziqlar hajmi', 'Milk holati', 'Tanlangan usullar', 'Ko‘rsatmaga ko‘ra qo‘shimcha muolajalar'],
        faq: [
          { q: 'Tozalashni qanchalik tez-tez qilish kerak?', a: 'Jadval yakka tartibda tanlanadi va gigiyena, ovqatlanish hamda milk holatiga bog‘liq. Shifokor qulay oraliqni aytadi.' },
          { q: 'Bu noxushmi?', a: 'Hissiyot tishlar sezuvchanligi va yotqiziqlar hajmiga bog‘liq. Noqulaylik haqida jarayon davomida shifokorga aytishingiz mumkin.' },
          { q: 'Tozalash tishni oqartiradimi?', a: 'Gigiyena karash va bo‘yoqlarni olib tashlab, tishlarga tabiiy rangini qaytaradi. Bu oqartirish bilan bir xil narsa emas.' }
        ]
      },
      surgery: {
        name: 'Jarrohlik',
        short: 'Tishlarni, shu jumladan aql tishlarini olib tashlash.',
        intro: 'Jarrohlik qabuli — saqlab bo‘lmaydigan tishlarni olib tashlash va og‘iz bo‘shlig‘ini keyingi davolashga tayyorlash. Olib tashlash haqidagi qaror faqat tashxisdan so‘ng qabul qilinadi.',
        when: ['Tish buzilgan va tiklab bo‘lmaydi', 'Aql tishi qo‘shnilariga xalaqit beradi yoki noto‘g‘ri chiqmoqda', 'Shifokor protezlash yoki ortodontiyadan oldin olib tashlashni tavsiya qilgan', 'Ko‘rik talab qiladigan o‘tkir holat'],
        stages: [
          { t: 'Ko‘rik va rentgen', d: 'Tish holati va atrofdagi to‘qimalarni baholash.' },
          { t: 'Og‘riqsizlantirish', d: 'Holatni hisobga olib yakka tartibda tanlanadi.' },
          { t: 'Olib tashlash', d: 'Tish holatiga qarab oddiy yoki murakkab.' },
          { t: 'Tavsiyalar va nazorat', d: 'Yaraga parvarish bo‘yicha yo‘riqnoma va nazorat tashrifi.' }
        ],
        factors: ['Olib tashlash murakkabligi', 'Tish holati va to‘qimalar ahvoli', 'Qo‘shimcha muolajalar zarurati', 'Tashxis hajmi'],
        faq: [
          { q: 'Olib tashlagandan keyin nima qilish kerak?', a: 'Shifokor yozma va og‘zaki tavsiyalar beradi: nima yeyish mumkin, yaraga qanday qarash kerak va qachon nazoratga kelish lozim.' },
          { q: 'Aql tishi doim olib tashlanadimi?', a: 'Yo‘q. Qaror tish holati, qo‘shni tishlar ahvoli va rentgen ma’lumotlariga bog‘liq.' },
          { q: 'Tunda murojaat qilsa bo‘ladimi?', a: 'Klinika kecha-yu kunduz ishlaydi. Oldindan qo‘ng‘iroq qiling — administrator tezroq ko‘rikka tushish yo‘lini aytadi.' }
        ]
      },
      whitening: {
        name: 'Oqartirish',
        short: 'Tish rangi uchun estetik muolajalar.',
        intro: 'Oqartirish tishlar rangini o‘zgartiradi. Muolajadan oldin doim ko‘rik va professional gigiyena o‘tkaziladi: shifokor emal va milk holatini baholab, sizning holatingizda qanday natija kutish mumkinligini tushuntiradi.',
        when: ['Tishlar rangi o‘zgargan', 'Tadbir rejalashtirilgan va tabassumni yangilash istagi bor', 'Qahva, choy yoki chekishdan bo‘yoq bor', 'Protezlashga tayyorgarlik va rang tanlash'],
        stages: [
          { t: 'Konsultatsiya', d: 'Emal, milk va muolajadan kutilganlarni baholash.' },
          { t: 'Tayyorgarlik', d: 'Professional gigiyena, zarur bo‘lsa — davolash.' },
          { t: 'Muolaja', d: 'Tanlangan protokol bo‘yicha oqartirish.' },
          { t: 'Natijani saqlash', d: 'Ovqatlanish va parvarish bo‘yicha tavsiyalar.' }
        ],
        factors: ['Boshlang‘ich rang va emal holati', 'Tanlangan protokol', 'Oldindan gigiyena zarurati', 'Muolajalar soni'],
        faq: [
          { q: 'Rang qanchalik o‘zgaradi?', a: 'Natija yakka tartibda bo‘lib, emalning boshlang‘ich holatiga bog‘liq. Shifokor aynan sizning holatingizda nimani kutish mumkinligini halol tushuntiradi.' },
          { q: 'Oqartirish plomba va koronkalarga ta’sir qiladimi?', a: 'Restavratsiya va koronkalar rangini o‘zgartirmaydi. Ular bo‘lsa, shifokor ishlar ketma-ketligini siz bilan muhokama qiladi.' },
          { q: 'Tayyorgarlik kerakmi?', a: 'Odatda oqartirishdan oldin professional gigiyena va zarur bo‘lsa davolash o‘tkaziladi.' }
        ]
      }
    }
  },

  prices: {
    title: 'Narxlar',
    lead: 'Asosiy yo‘nalishlar bo‘yicha so‘mdagi taxminiy narxlar. Aniq summani shifokor ko‘rik va tashxisdan so‘ng, davolash boshlanishidan oldin aytadi.',
    search: 'Xizmat bo‘yicha qidiruv…',
    all: 'Barcha toifalar',
    empty: 'Bu so‘rov bo‘yicha hech narsa topilmadi. Boshqa so‘zni sinab ko‘ring yoki bizga yozing — aytib beramiz.',
    note: 'Davolashning yakuniy narxi ko‘rik, tashxis va yakka tartibdagi davolash rejasi tuzilgandan so‘ng belgilanadi.',
    pending: 'Narxlar tayyorlanmoqda',
    pendingText: 'Amaldagi narxlar hozir klinika tomonidan kelishilmoqda va shu yerda paydo bo‘ladi. Hozircha har qanday xizmat narxini administratordan aniqlashtirish mumkin — messenjerda yoki telefon orqali javob beramiz.',
    ask: 'Narxni so‘rash',
    categories: {
      consult: { name: 'Konsultatsiya va tashxis', items: { examination: 'Stomatolog konsultatsiyasi va ko‘rik', xrayTarget: 'Tishning nishonli surati', xrayPano: 'Panoramik surat (OPTG)', plan: 'Davolash rejasini tuzish' } },
      therapy: { name: 'Terapiya', items: { caries: 'Kariesni davolash', pulpitis1: 'Pulpitni davolash (bitta kanal)', pulpitisMulti: 'Pulpitni davolash (bir necha kanal)', restoration: 'Tishning badiiy restavratsiyasi' } },
      surgery: { name: 'Jarrohlik', items: { extractionSimple: 'Tishni olib tashlash (oddiy)', extractionComplex: 'Tishni olib tashlash (murakkab)', wisdom: 'Aql tishini olib tashlash' } },
      implant: { name: 'Implantatsiya', items: { implantPlan: 'Implantatsiyani rejalashtirish', implantPlacement: 'Implant o‘rnatish', implantCrown: 'Implantga koronka' } },
      prosthetics: { name: 'Protezlash', items: { crownCeramic: 'Metallokeramik koronka', crownZirconia: 'Sirkoniy dioksidli koronka', veneer: 'Vinir', denture: 'Olinadigan protez' } },
      ortho: { name: 'Ortodontiya', items: { orthoConsult: 'Ortodont konsultatsiyasi', bracesMetal: 'Metall breket tizimi', bracesCeramic: 'Keramik breket tizimi', aligners: 'Elaynerlar' } },
      kids: { name: 'Bolalar stomatologiyasi', items: { kidsConsult: 'Bolalar stomatologi konsultatsiyasi', kidsCaries: 'Bolada kariesni davolash', sealing: 'Fissuralarni germetizatsiya qilish' } },
      hygiene: { name: 'Gigiyena va profilaktika', items: { hygieneComplex: 'Kompleks professional gigiyena', airflow: 'Air Flow tozalash', whiteningOffice: 'Kabinet oqartirishi' } }
    }
  },

  doctors: {
    title: 'Shifokorlar',
    lead: 'Stomatologiyada ko‘pincha nafaqat klinika, balki aniq shifokor ham tanlanadi. Bu yerda klinika mutaxassislarining kartochkalari paydo bo‘ladi.',
    placeholderName: 'Klinika mutaxassisi',
    placeholderTitle: 'Kartochka tayyorlanmoqda',
    placeholderLead: 'F.I.Sh., mutaxassisligi, ish staji, ma’lumoti va yo‘nalishlari klinika bilan kelishilgach hamda yagona uslubda suratga olingach paydo bo‘ladi.',
    specialtyLabel: 'Yo‘nalish',
    card: { experience: 'Ish staji', education: 'Ma’lumoti', langs: 'Qabul tillari', focus: 'Ish yo‘nalishlari', book: 'Shifokorga yozilish' },
    pending: 'Aniqlashtiriladi',
    langsValue: 'Rus, o‘zbek',
    years: { one: 'yil', other: 'yil' },
    yearsLess: 'bir yildan kam',
    profileTitle: 'Mutaxassis profili',
    profileLead: 'Shifokorning to‘liq kartochkasi ma’lumotlar klinika tomonidan tasdiqlangandan so‘ng chop etiladi. Qabulga hozir ham yozilishingiz mumkin — administrator vazifangizga mos mutaxassisni tanlaydi.',
    photoNote: 'Shifokor surati uchun joy',
    ctaTitle: 'Qaysi shifokorga yozilishni bilmayapsizmi?',
    ctaLead: 'Holatni administratorga tushuntiring — u mutaxassisni tanlab, qulay vaqtni aytadi.'
  },

  about: {
    title: 'Klinika haqida',
    lead: 'UMID Medical Centre — Buxoro viloyati Kogon shahridagi zamonaviy stomatologiya klinikasi. Biz kecha-yu kunduz ishlaymiz va barcha yoshdagi bemorlarni qabul qilamiz.',
    storyTitle: 'Nega aynan shunday ishlaymiz',
    story: [
      'Biz oddiy kuzatuvdan boshladik: ko‘pincha bemor davolanishdan emas, noaniqlikdan qo‘rqadi. Tish bilan nima bo‘layotgani, bu qancha turishi va tashrif nima bilan tugashi tushunarsiz.',
      'Shuning uchun UMID Medical Centre’dagi qabul tushuntirish atrofida qurilgan. Shifokor ko‘rikdan o‘tkazadi, zarur bo‘lsa rentgen tayinlaydi, holatni ko‘rsatadi va variantlarni taklif qiladi — bosqichlar, muddatlar va taxminiy narx bilan.',
      'Qaror bemorda qoladi. Biz shoshirmaymiz va turib olmaymiz: odamda o‘ylash va savol berish uchun vaqt bo‘lishi kerak. Kecha-yu kunduz ishlash ham shu maqsadda — murojaat chindan zarur bo‘lgan paytda mumkin bo‘lishi uchun.'
    ],
    valuesTitle: 'Ish tamoyillari',
    values: [
      { t: 'Davolashdan oldin tashxis', d: 'Klinik holatni tushunmasdan ishni boshlamaymiz.' },
      { t: 'Shaffof narx', d: 'Smeta davolashdan oldin muhokama qilinadi, o‘zgarishlar — faqat kelishuv bilan.' },
      { t: 'Sterillik', d: 'Har qabulda asboblarni qayta ishlash va bir martalik materiallar.' },
      { t: 'Oilaviy format', d: 'Kattalar va bolalar qabuli bitta klinikada.' },
      { t: 'Bemor tili', d: 'Rus va o‘zbek tillarida muloqot qilamiz, murakkab atamalarsiz tushuntiramiz.' },
      { t: '24/7 ochiq', d: 'Klinika kecha-yu kunduz, dam olish kunlarisiz ishlaydi.' }
    ],
    galleryTitle: 'Klinika ichkaridan',
    galleryLead: 'Klinikaning haqiqiy suratlari professional suratga olishdan so‘ng qo‘shiladi. Quyida ular uchun tayyorlangan joylar.',
    gallery: [
      { t: 'Fasad va kirish', d: 'Klinikani ko‘chadan qanday topish mumkin' },
      { t: 'Resepshn', d: 'Kutib olish va rasmiylashtirish' },
      { t: 'Kabinet', d: 'Shifokorning ish joyi' },
      { t: 'Uskunalar', d: 'Tashxis va davolash' },
      { t: 'Sterilizatsiya xonasi', d: 'Asboblarni qayta ishlash' },
      { t: 'Jamoa', d: 'Shifokorlar va administratorlar' }
    ],
    techTitle: 'Texnologiyalar va jihozlar',
    techLead: 'Uskunalar ro‘yxati klinika tomonidan aniqlashtiriladi. Biz faqat kabinetda haqiqatan mavjud bo‘lgan narsani ko‘rsatamiz.',
    techNote: 'Bo‘lim haqiqiy ma’lumotlar uchun tayyorlangan: uskunalar ro‘yxati, ishlab chiqaruvchilar va vazifasi tasdiqlangandan so‘ng paydo bo‘ladi.'
  },

  patients: {
    title: 'Bemorlarga',
    lead: 'Tashrifga tayyorgarlikda yordam beradigan hamma narsa: qabul qanday o‘tadi, o‘zingiz bilan nima olish kerak, davolashni qanday to‘lash mumkin va qanday hujjatlarni so‘rasangiz bo‘ladi.',
    tabs: { visit: 'Qabul qanday o‘tadi', prepare: 'Tashrifga tayyorgarlik', faq: 'Ko‘p beriladigan savollar', payment: 'To‘lov', docs: 'Hujjatlar' },
    visitTitle: 'Qabul qanday o‘tadi',
    visitLead: 'Yetti qadam — yozilishdan davolashdan keyingi tavsiyalargacha.',
    prepareTitle: 'Tashrifga tayyorgarlik',
    prepareLead: 'Murakkab hech narsa yo‘q. Bu mayda-chuydalar qabulda vaqtni tejaydi va shifokorga holatni tezroq tushunishga yordam beradi.',
    prepare: [
      { t: 'Shaxsni tasdiqlovchi hujjat', d: 'Bemor kartasini rasmiylashtirish uchun kerak bo‘ladi.' },
      { t: 'Oldingi rentgenlar va xulosalar', d: 'Agar bo‘lsa — chop etilgan nusxa yoki telefondagi faylni olib keling.' },
      { t: 'Dorilar va allergiyalar ro‘yxati', d: 'Ayniqsa surunkali kasalliklar va dori qabulida muhim.' },
      { t: '5–10 daqiqa oldin keling', d: 'Xotirjam rasmiylashtirasiz va savollarni qabul oldidan muhokama qilasiz.' },
      { t: 'Bolalar uchun — odatiy o‘yinchoq', d: 'Tanish narsa bolaga o‘zini ishonchli his qilishga yordam beradi.' },
      { t: 'Savollarni oldindan yozing', d: 'Qabulda hech narsani unutmaslik uchun eslatmalarga yozib qo‘ying.' }
    ],
    faqTitle: 'Ko‘p beriladigan savollar',
    faq: [
      { q: 'Oldindan yozilish kerakmi?', a: 'Ha, shunda shifokorga qulay vaqtda va kutmasdan tushasiz. Klinika kecha-yu kunduz ishlaydi, shuning uchun istalgan vaqtda murojaat qilish mumkin — lekin yozilib kelganda qabul tezroq o‘tadi.' },
      { q: 'Tish davolash og‘riqlimi?', a: 'Davolash mahalliy og‘riqsizlantirish ostida o‘tkaziladi, uni shifokor yakka tartibda tanlaydi. Hissiyot va hayajoningiz haqida ayting — shifokor buni hisobga olib, har bir qadamni tushuntiradi.' },
      { q: 'Davolash qancha davom etadi?', a: 'Klinik holatga bog‘liq. Oddiy davolash ko‘pincha bir tashrifni oladi, implantatsiya va ortodontiya esa bir necha bosqichga mo‘ljallangan. Muddatlarni shifokor tashxisdan so‘ng aytadi.' },
      { q: 'Narxni qanday bilish mumkin?', a: '«Narxlar» bo‘limida taxminiy narxlar bor. Yakuniy narx ko‘rik, tashxis va yakka tartibdagi reja tuzilgandan so‘ng, ish boshlanishidan oldin belgilanadi.' },
      { q: 'Onlayn konsultatsiya olish mumkinmi?', a: 'Administrator tashkiliy savollarga Telegram yoki WhatsAppda javob beradi. To‘liq shifokor konsultatsiyasi ko‘rikni talab qiladi, shuning uchun tashxis va davolash rejasi masofadan qo‘yilmaydi.' },
      { q: 'Qanday hujjatlar kerak?', a: 'Birlamchi qabul uchun shaxsni tasdiqlovchi hujjat yetarli. Oldingi rentgenlar, xulosalar yoki qabul qilinayotgan dorilar haqidagi ma’lumot bo‘lsa — o‘zingiz bilan oling.' },
      { q: 'Bolalarni qabul qilasizmi?', a: 'Ha, klinikada bolalar qabuli bor. Birinchi tashrif formati bola xotirjam bo‘lishi uchun oldindan kelishiladi.' },
      { q: 'Tunda ishlaysizmi?', a: 'Ha, klinika 24/7, dam olish kunlarisiz ishlaydi. Tashrifdan oldin qo‘ng‘iroq qilganingiz ma’qul — administrator qabulni tayyorlaydi.' }
    ],
    paymentTitle: 'To‘lov',
    paymentLead: 'To‘lov usullari klinika administratoridan aniqlashtiriladi — amaldagi ro‘yxat tasdiqlangandan so‘ng shu yerda paydo bo‘ladi.',
    payment: [
      { t: 'Smeta kelishilgandan keyin to‘lov', d: 'Summani davolash boshlanishidan oldin bilasiz.' },
      { t: 'Bosqichma-bosqich to‘lov', d: 'Uzoq davolashda to‘lov bosqichlarga bo‘linishi mumkin — administratordan so‘rang.' },
      { t: 'To‘lov hujjatlari', d: 'Tasdiqlovchi hujjatlar so‘rov bo‘yicha beriladi.' }
    ],
    docsTitle: 'Hujjatlar',
    docsLead: 'Bemor uchun ma’lumot va klinikaning huquqiy hujjatlari. Fayllar tayyor bo‘lgani sari chop etiladi.',
    documents: {
      license: { t: 'Tibbiy faoliyat litsenziyasi', d: 'Hujjat nusxasi klinika tomonidan chop etiladi' },
      rules: { t: 'Pullik xizmatlar ko‘rsatish qoidalari', d: 'Yozilish, to‘lov va tashrifni bekor qilish tartibi' },
      privacy: { t: 'Maxfiylik siyosati', d: 'Shaxsiy ma’lumotlarni qanday qayta ishlaymiz' },
      consent: { t: 'Shaxsiy ma’lumotlarni qayta ishlashga rozilik', d: 'Qabulda to‘ldiriladigan shakl' },
      terms: { t: 'Saytdan foydalanish shartlari', d: 'Klinika saytidan foydalanish qoidalari' },
      info: { t: 'Bemor uchun ma’lumot', d: 'Bemor huquqlari va murojaat tartibi' }
    },
    open: 'Ochish'
  },

  reviews: {
    title: 'Sharhlar',
    lead: 'Sharhlar klinikada qanday muloqot qilishlari, narxni qanday tushuntirishlari va bemorga qanday munosabatda bo‘lishlarini tushunishga yordam beradi. Biz faqat tashqi platformalardagi haqiqiy sharhlarni joylaymiz.',
    emptyTitle: 'Bu yerda bemorlarning haqiqiy sharhlari bo‘ladi',
    emptyText: 'Biz o‘ylab topilgan sharhlarni joylamaymiz. Klinika xaritalar va ijtimoiy tarmoqlardagi profillarni ulashi bilan sharhlar manba havolasi bilan birga shu yerda paydo bo‘ladi.',
    ratingLabel: 'O‘rtacha baho',
    countLabel: 'sharh',
    source: 'Manba',
    pending: 'Chop etilishi kutilmoqda',
    sourcesTitle: 'Sharhlar platformalari',
    sourcesLead: 'Klinika profillariga havolalar ular ulangandan so‘ng paydo bo‘ladi.',
    sources: { google: 'Google Xaritalar', yandex: 'Yandex Xaritalar', twogis: '2GIS', instagram: 'Instagram' },
    leaveTitle: 'Bizda qabulda bo‘lganmisiz?',
    leaveLead: 'Tajribangiz haqida gapiring — bu boshqa bemorlarga qaror qabul qilishga, bizga esa yaxshilanishga yordam beradi.',
    leaveCta: 'Telegramda sharh yozish'
  },

  contacts: {
    title: 'Aloqa',
    lead: 'Klinika kecha-yu kunduz ishlaydi. Qo‘ng‘iroq qiling, messenjerga yozing yoki ariza qoldiring — administrator qulay vaqtni tanlashga yordam beradi.',
    labels: { address: 'Manzil', phone: 'Telefon', hours: 'Ish vaqti', messengers: 'Messenjerlar', landmarks: 'Qanday yetib borish mumkin', form: 'Yozilish shakli', socials: 'Ijtimoiy tarmoqlar' },
    landmarksTitle: 'Mo‘ljallar va to‘xtash joyi',
    landmarksText: 'Kirish, to‘xtash joyi va eng yaqin bekat haqidagi batafsil ma’lumot klinika tomonidan qo‘shiladi. Kirishni topa olmasangiz — qo‘ng‘iroq qiling, administrator yo‘lni aytadi.',
    mapNote: 'Xaritadagi aniq nuqta klinika koordinatalarni tasdiqlagandan so‘ng paydo bo‘ladi. Hozircha manzilni qulay xarita xizmatida ochish mumkin.',
    openGoogle: 'Google Xaritalarda ochish',
    openYandex: 'Yandex Xaritalarda ochish',
    formTitle: 'Ariza qoldirish',
    formLead: 'Qisqa shaklni to‘ldiring — administrator vaqtni tasdiqlash uchun siz bilan bog‘lanadi.',
    hoursNote: 'Qabul dam olish va bayram kunlari ham kecha-yu kunduz olib boriladi.'
  },

  booking: {
    title: 'Qabulga yozilish',
    lead: 'Shaklni to‘ldiring — administrator qo‘ng‘iroq qilib, vaqtni tasdiqlaydi va savollarga javob beradi.',
    fields: { name: 'Ism', phone: 'Telefon', service: 'Xizmat', date: 'Istalgan sana', time: 'Istalgan vaqt', comment: 'Izoh' },
    ph: { name: 'Sizga qanday murojaat qilaylik', phone: '+998 __ ___ __ __', comment: 'Nima bezovta qilmoqda yoki qanday savolni muhokama qilmoqchisiz' },
    selectService: 'Tanlanmagan / konsultatsiya kerak',
    anyTime: 'Istalgan qulay vaqt',
    times: { morning: 'Ertalab (08:00–12:00)', day: 'Kunduzi (12:00–17:00)', evening: 'Kechqurun (17:00–21:00)', night: 'Tunda (21:00–08:00)' },
    consent: 'Tugmani bosish orqali siz shaxsiy ma’lumotlarni qayta ishlashga rozilik bildirasiz.',
    consentLink: 'Maxfiylik siyosati',
    submit: 'Arizani yuborish',
    altText: 'Shaklni to‘ldirishni istamaysizmi? Bizga to‘g‘ridan-to‘g‘ri yozing',
    errors: { name: 'Sizga qanday murojaat qilishni ko‘rsating', phone: 'To‘g‘ri telefon raqamini kiriting', consent: 'Shaxsiy ma’lumotlarni qayta ishlashga rozilik kerak' },
    success: {
      title: 'Rahmat! Arizangiz yuborildi',
      text: 'Administrator vaqtni tasdiqlash uchun siz bilan bog‘lanadi.',
      dupTitle: 'Tasdiqlashni tezlashtirmoqchimisiz?',
      dupText: 'Arizani messenjerda takrorlang — shunda administrator uni tezroq ko‘radi.',
      close: 'Yopish',
      labels: { name: 'Ism', phone: 'Telefon', service: 'Xizmat', when: 'Qachon' }
    },
    demoNote: 'Shakl namoyish rejimida ishlaydi: ariza klinikaga avtomatik yuborilmadi va hech qayerda saqlanmaydi. Administrator uni olishi uchun arizani Telegram yoki WhatsApp orqali takrorlang.',
    waMessage: 'Assalomu alaykum! Qabulga yozilmoqchiman.'
  },

  footer: {
    slogan: 'Har kuni tabassumingiz haqida g‘amxo‘rlik',
    about: 'Buxoro viloyati Kogon shahridagi stomatologiya klinikasi. Kecha-yu kunduz qabul, bolalar va kattalar stomatologiyasi.',
    navTitle: 'Navigatsiya',
    servicesTitle: 'Xizmatlar',
    contactsTitle: 'Aloqa',
    docsTitle: 'Hujjatlar',
    rights: 'Barcha huquqlar himoyalangan.',
    disclaimer: 'Saytdagi ma’lumot ma’lumotnoma xarakteriga ega bo‘lib, ommaviy oferta yoki tibbiy tavsiya hisoblanmaydi. Davolash zarurati va hajmini shifokor yuzma-yuz ko‘rikdan so‘ng belgilaydi. Qarshi ko‘rsatmalar mavjud, mutaxassis konsultatsiyasi zarur.',
    langTitle: 'Sayt tili'
  },

  notFound: {
    title: 'Sahifa topilmadi',
    lead: 'Ehtimol, havola eskirgan yoki manzilda xatolik bor. Bosh sahifaga qayting yoki kerakli bo‘limni tanlang.',
    cta: 'Bosh sahifaga'
  },

  seo: {
    serviceTitle: 'Kogon va Buxoroda {name} — UMID Medical Centre',
    doctorTitle: 'Klinika shifokori — UMID Medical Centre, Kogon',
    pages: {
      home: { title: 'UMID Medical Centre — Kogon va Buxoroda stomatologiya, 24/7', description: 'Kogondagi (Buxoro viloyati) butun oila uchun zamonaviy stomatologiya. Tish davolash, implantatsiya, protezlash, ortodontiya va bolalar stomatologiyasi. Kecha-yu kunduz: {phone}.' },
      about: { title: 'Klinika haqida — UMID Medical Centre, Kogon', description: 'UMID Medical Centre’da qabul qanday tashkil etilgan: tashxis, davolash rejasi, shaffof narx va Kogon shahridagi kecha-yu kunduzgi ish rejimi.' },
      services: { title: 'Kogonda stomatologiya xizmatlari — UMID Medical Centre', description: 'Kogondagi UMID Medical Centre klinikasida terapiya, implantatsiya, protezlash, ortodontiya, bolalar stomatologiyasi, gigiyena, jarrohlik va oqartirish.' },
      prices: { title: 'Kogon va Buxoroda stomatologiya narxlari — UMID Medical Centre', description: 'Stomatologiyaning asosiy yo‘nalishlari bo‘yicha so‘mdagi taxminiy narxlar. Yakuniy narx — ko‘rik va tashxisdan so‘ng.' },
      doctors: { title: 'Klinika shifokorlari — UMID Medical Centre, Kogon', description: 'UMID Medical Centre stomatologiya klinikasi mutaxassislari: ish yo‘nalishlari, ma’lumoti va muloqot tillari.' },
      reviews: { title: 'Bemorlar sharhlari — UMID Medical Centre', description: 'Kogondagi UMID Medical Centre stomatologiya klinikasi haqidagi haqiqiy sharhlar va tashqi platformalarga havolalar.' },
      patients: { title: 'Bemorlarga: qabul, savollar va hujjatlar — UMID Medical Centre', description: 'Tashrifga tayyorgarlik, ko‘p beriladigan savollarga javoblar, to‘lov usullari va Kogondagi UMID Medical Centre hujjatlari.' },
      contacts: { title: 'Aloqa va manzil — UMID Medical Centre, Kogon', description: 'Buxoro shoh ko‘chasi, 21A, Kogon shahri, Buxoro viloyati. Telefon {phone}, Telegram va WhatsApp. Kecha-yu kunduz, dam olish kunlarisiz.' },
      privacy: { title: 'Maxfiylik siyosati — UMID Medical Centre', description: 'UMID Medical Centre saytda ariza qoldirgan bemorlarning shaxsiy ma’lumotlarini qanday qayta ishlaydi va himoya qiladi.' },
      terms: { title: 'Xizmat ko‘rsatish qoidalari — UMID Medical Centre', description: 'Kogon shahridagi UMID Medical Centre klinikasida yozilish, to‘lov va stomatologiya xizmatlarini ko‘rsatish qoidalari.' }
    }
  },

  legal: {
    updated: 'Hujjat klinika sayti uchun tayyorlangan va ishga tushirishdan oldin yakuniy tahrirda tasdiqlanadi.',
    privacy: {
      title: 'Maxfiylik siyosati',
      lead: 'Hujjat sayt orqali qanday ma’lumotlarni olishimizni, ular nima uchun kerakligini va qanday himoyalanishini tushuntiradi.',
      blocks: [
        { h: 'Qanday ma’lumotlarni yig‘amiz', p: 'Yozilish shakli orqali biz faqat siz o‘zingiz kiritgan ma’lumotlarni olamiz: ism, telefon raqami, tanlangan xizmat, tashrifning istalgan sanasi va vaqti hamda izoh matni.' },
        { h: 'Bu ma’lumotlar nima uchun kerak', list: ['Siz bilan bog‘lanish va qabul vaqtini tasdiqlash', 'Vazifangizga mos mutaxassisni tanlash', 'Izohda berilgan savolga javob berish', 'Klinika bemorlarini ro‘yxatga olish'] },
        { h: 'Ma’lumotlar kimga beriladi', p: 'Ma’lumotlardan bemorlarni yozib olish uchun mas’ul klinika xodimlari foydalanadi. Biz ularni reklama maqsadida uchinchi shaxslarga sotmaymiz va bermaymiz.' },
        { h: 'Ma’lumotlar qancha saqlanadi', p: 'Ma’lumotlar qabulni tashkil etish va O‘zbekiston Respublikasi qonunchiligi talablariga muvofiq tibbiy hujjatlarni yuritish uchun zarur bo‘lgan muddatda saqlanadi.' },
        { h: 'Sizning huquqlaringiz', list: ['Siz haqingizda qanday ma’lumotlar saqlanayotganini so‘rash', 'Noaniq ma’lumotlarni tuzatishni so‘rash', 'Ma’lumotlarni qayta ishlashga rozilikni qaytarib olish', 'Saqlash uchun qonuniy asos bo‘lmasa, ma’lumotlarni o‘chirishni so‘rash'] },
        { h: 'Cookie fayllari va analitika', p: 'Sayt sahifalar qulayligini baholash uchun texnik cookie fayllari va veb-analitika xizmatlaridan foydalanishi mumkin. Bu ma’lumotlar shaxssizlantirilgan va aniq bemorni aniqlashga imkon bermaydi.' },
        { h: 'Biz bilan qanday bog‘lanish mumkin', p: 'Shaxsiy ma’lumotlarni qayta ishlash bo‘yicha savollar uchun {phone} raqamiga qo‘ng‘iroq qiling yoki klinikaning Telegram yoki WhatsAppiga yozing.' }
      ]
    },
    terms: {
      title: 'Xizmat ko‘rsatish qoidalari',
      lead: 'Hujjat yozilish, qabul va to‘lov qanday tashkil etilganini hamda davolashdan oldin nimani bilish muhimligini tushuntiradi.',
      blocks: [
        { h: 'Saytdagi ma’lumot', p: 'Sayt materiallari ma’lumotnoma xarakteriga ega, ommaviy oferta emas va shifokorning yuzma-yuz konsultatsiyasini almashtirmaydi. Davolash zarurati, hajmi va ketma-ketligini mutaxassis ko‘rikdan so‘ng belgilaydi.' },
        { h: 'Qabulga yozilish', p: 'Telefon, Telegram yoki WhatsApp orqali, shuningdek saytdagi shakl orqali yozilish mumkin. Saytdan kelgan ariza — bu vaqtni tasdiqlash so‘rovi, yakuniy yozuv emas: administrator kelishish uchun siz bilan bog‘lanadi.' },
        { h: 'Davolash narxi', p: 'Saytdagi narxlar taxminiy. Yakuniy narx ko‘rik, tashxis va yakka tartibdagi davolash rejasi tuzilgandan so‘ng belgilanadi. Davolash jarayonida narxni o‘zgartirish faqat bemor bilan kelishilgan holda mumkin.' },
        { h: 'To‘lov', p: 'To‘lov davolash rejasi kelishilgandan so‘ng amalga oshiriladi. Mavjud to‘lov usullari klinika administratoridan aniqlashtiriladi.' },
        { h: 'Tashrifni bekor qilish va ko‘chirish', p: 'Rejalar o‘zgargan bo‘lsa, bu haqda oldindan xabar bering — shunda biz vaqtni boshqa bemorga taklif qilamiz, sizga esa qulay vaqtni tanlaymiz.' },
        { h: 'Tibbiy natijalar', p: 'Klinika aniq tibbiy natijani kafolatlamaydi: u klinik holatga, sog‘liq ahvoliga va shifokor tavsiyalariga rioya qilishga bog‘liq. Biz bajarilgan ish sifati va qo‘llanilgan usullar uchun javob beramiz.' },
        { h: 'Fikr-mulohaza', p: 'Klinika ishi bo‘yicha savol yoki e’tirozingiz bo‘lsa, administratorga {phone} raqami orqali bildiring — biz holatni ko‘rib chiqamiz.' }
      ]
    }
  }
};

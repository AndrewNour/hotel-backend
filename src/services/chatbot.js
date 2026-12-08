const Room = require('../models/Room');
const Booking = require('../models/Booking');
const ChatSession = require('../models/ChatSession');

const QUICK_REPLIES = {
  en: [
    'Available Rooms Today',
    'Suite Prices',
    'Check-in & Check-out Times',
    'Dining & Spa',
    'My Booking Status',
  ],
  ar: [
    'الغرف المتاحة اليوم',
    'أسعار الأجنحة',
    'مواعيد تسجيل الدخول',
    'المطاعم والسبا',
    'حالة حجزي',
  ],
};

const detectIntent = (text = '') => {
  const q = text.toLowerCase();
  if (/(availab|free|open|today|book a suite|متاح|متوفر|اليوم|احجز|حجز جناح)/.test(q)) {
    return 'availability';
  }
  if (/(price|cost|rate|how much|cheap|expensive|suite price|سعر|أسعار|اسعار|بكام|تكلفة)/.test(q)) {
    return 'pricing';
  }
  if (/(check-in|check in|check-out|check out|time|arrival|مواعيد|دخول|خروج|وقت)/.test(q)) {
    return 'checkin_times';
  }
  if (/(dining|restaurant|food|breakfast|dinner|spa|pool|massage|gym|مطعم|مطاعم|طعام|إفطار|افطار|سبا|مسبح|عشاء)/.test(q)) {
    return 'amenities';
  }
  if (/(my booking|reservation|status|cancel|حجزي|حجزى|حالة الحجز|إلغاء|الغاء)/.test(q)) {
    return 'booking_status';
  }
  if (/(staff|human|reception|agent|help|موظف|استقبال|تحدث مع|مساعدة)/.test(q)) {
    return 'escalate';
  }
  if (/(hello|hi|hey|welcome|مرحبا|أهلا|اهلا|السلام|صباح|مساء)/.test(q)) {
    return 'greeting';
  }
  return 'general';
};

const processChatMessage = async ({ sessionId, text, language = 'en', userId = null }) => {
  const lang = language === 'ar' ? 'ar' : 'en';
  const intent = detectIntent(text);
  let reply = '';
  let escalatedToStaff = false;

  if (intent === 'greeting') {
    reply =
      lang === 'ar'
        ? 'أهلاً بك في فندق ومنتجع أوريليا! 🌟 يسعدني مساعدتك على مدار الساعة في حجز الأجنحة، معرفة الأسعار، المطاعم والسبا، أو متابعة حجزك. كيف يمكنني خدمتك اليوم؟'
        : 'Welcome to Aurelia Luxury Resort! 🌟 I am your 24/7 hotel assistant. I can help you with live suite availability, nightly rates, dining & spa reservations, or your booking status. How may I assist you today?';
  } else if (intent === 'availability') {
    const availableRooms = await Room.find({ status: 'available' })
      .sort({ pricePerNight: 1 })
      .limit(5);

    if (availableRooms.length === 0) {
      reply =
        lang === 'ar'
          ? 'حالياً جميع الغرف محجوزة لليوم، لكن يمكنك اختيار تواريخ قادمة من صفحة الغرف أو التواصل مع موظف الاستقبال لإدراجك في قائمة الأولوية.'
          : 'All suites are currently occupied at this moment. You can select upcoming dates on our Rooms page or connect with reception for priority availability.';
    } else {
      const list = availableRooms
        .map((r) =>
          lang === 'ar'
            ? `• ${r.titleAr || r.title} (غرفة ${r.roomNumber}) — $${r.pricePerNight}/ليلة`
            : `• ${r.title} (Room ${r.roomNumber}) — $${r.pricePerNight}/night`
        )
        .join('\n');

      reply =
        lang === 'ar'
          ? `لدينا حالياً ${availableRooms.length} خيارات فاخرة متاحة فوراً:\n${list}\n\nيمكنك الحجز الفوري من صفحة "الغرف والأجنحة" مع تأكيد لحظي!`
          : `We currently have ${availableRooms.length} luxury options available right now:\n${list}\n\nYou can reserve instantly from our Suites & Villas page with real-time confirmation!`;
    }
  } else if (intent === 'pricing') {
    const rooms = await Room.find().sort({ pricePerNight: 1 });
    if (rooms.length === 0) {
      reply =
        lang === 'ar'
          ? 'تبدأ أسعارنا من 240 دولاراً لليلة للأجنحة الفاخرة.'
          : 'Our luxury suite rates start from $240 per night.';
    } else {
      const minPrice = rooms[0].pricePerNight;
      const maxPrice = rooms[rooms.length - 1].pricePerNight;
      const typesSummary =
        lang === 'ar'
          ? `تتراوح أسعار الإقامة لدينا بين $${minPrice} و $${maxPrice} لليلة الواحدة:\n• غرف ديلوكس وتنفيذية: تبدأ من $${minPrice}/ليلة\n• أجنحة المحيط الفاخرة: من $380 إلى $550/ليلة\n• بنتهاوس وفيلا الشاطئ الملكية: حتى $${maxPrice}/ليلة\n\nالأسعار تشمل الإفطار الفاخر، الدخول إلى المسبح اللامتناهي، والواي فاي فائق السرعة.`
          : `Our nightly rates range from $${minPrice} to $${maxPrice}:\n• Deluxe & Executive Suites: starting from $${minPrice}/night\n• Ocean View Suites: $380 – $550/night\n• Horizon Penthouse & Royal Beach Villas: up to $${maxPrice}/night\n\nAll stays include gourmet breakfast, infinity pool access, and high-speed Wi-Fi.`;
      reply = typesSummary;
    }
  } else if (intent === 'checkin_times') {
    reply =
      lang === 'ar'
        ? '⏰ مواعيد الفندق:\n• تسجيل الدخول (Check-in): من الساعة 3:00 عصراً\n• تسجيل المغادرة (Check-out): حتى الساعة 12:00 ظهراً\n• يتوفر تسجيل دخول مبكر أو مغادرة متأخرة حسب التوفر، كما يعمل مكتب الاستقبال والكونسيرج على مدار 24 ساعة.'
        : '⏰ Hotel Check-in & Check-out Policy:\n• Check-in: from 3:00 PM\n• Check-out: until 12:00 PM (Noon)\n• Early check-in and late check-out are available upon request. Our reception desk operates 24/7.';
  } else if (intent === 'amenities') {
    reply =
      lang === 'ar'
        ? '✨ تجارب ومرافق أوريليا الفاخرة:\n• مطعم أزور الفاخر المطل على البحر (إفطار، غداء، وعشاء رومانسي)\n• سبا ومركز استشفاء حراري فاخر مع جلسات مساج عالمية\n• مسبح إنفينيتي بإطلالة بانورامية على الغروب\n• قاعة الاحتفالات والمؤتمرات الكبرى\n\nتصفح صفحة "الخدمات والمرافق" لمزيد من التفاصيل!'
        : '✨ Aurelia Dining & Wellness Experiences:\n• Azure Oceanfront Fine Dining (Breakfast, Lunch & Sunset Tasting Menu)\n• Thermal Sanctuary Spa & Private Wellness Rituals\n• Heated Oceanfront Infinity Pool & Cabanas\n• Grand Ballroom & Executive Event Halls\n\nVisit our Services & Amenities page to explore full details!';
  } else if (intent === 'booking_status') {
    if (userId) {
      const recentBookings = await Booking.find({ userId })
        .populate('roomId', 'title titleAr roomNumber')
        .sort({ createdAt: -1 })
        .limit(3);

      if (recentBookings.length > 0) {
        const lines = recentBookings
          .map((b) => {
            const roomName =
              lang === 'ar'
                ? b.roomId?.titleAr || b.roomId?.title || 'جناح فاخر'
                : b.roomId?.title || 'Luxury Suite';
            return `• ${b.bookingCode} — ${roomName} (${b.status}) — $${b.totalPrice}`;
          })
          .join('\n');

        reply =
          lang === 'ar'
            ? `إليك أحدث حجوزاتك المسجلة:\n${lines}\n\nيمكنك إدارة حجوزاتك بالكامل من صفحة "حجوزاتي".`
            : `Here are your latest reservations:\n${lines}\n\nYou can manage all details anytime from your "My Bookings" page.`;
      } else {
        reply =
          lang === 'ar'
            ? 'لا توجد حجوزات مسجلة في حسابك حالياً. يمكنك استكشاف الأجنحة المتاحة وحجز إقامتك في ثوانٍ!'
            : 'You do not have any bookings yet. Explore our Suites & Villas to book your luxury stay in seconds!';
      }
    } else {
      reply =
        lang === 'ar'
          ? 'لمعرفة حالة حجزك، يرجى تسجيل الدخول إلى حسابك ثم فتح صفحة "حجوزاتي" لمتابعة الحالة الفورية.'
          : 'To check your personal booking status, please sign in to your account and visit "My Bookings" for real-time updates.';
    }
  } else if (intent === 'escalate') {
    escalatedToStaff = true;
    reply =
      lang === 'ar'
        ? 'تم تحويل طلبك إلى فريق الاستقبال الفاخر (الكونسيرج) وسيتواصل معك أحد موظفينا فوراً. كما يمكنك الاتصال بنا مباشرة على 201000000000+.'
        : 'Your request has been flagged for our live Front Desk Concierge team! A specialist will assist you shortly, or you may reach us directly at +1 (800) 555-0199.';
  } else {
    reply =
      lang === 'ar'
        ? 'شكراً لتواصلك مع مساعد فندق أوريليا! يمكنني مساعدتك فوراً في معرفة الغرف المتاحة اليوم، أسعار الأجنحة، مواعيد تسجيل الدخول، المطاعم والسبا، أو تحويلك لموظف الاستقبال. اختر أحد الأزرار السريعة أدناه أو اكتب استفسارك.'
        : 'Thank you for messaging Aurelia Hotel Assistant! I can instantly help with live room availability, suite pricing, check-in hours, dining & spa reservations, or connect you to reception. Try one of the quick options below or ask freely!';
  }

  let session = await ChatSession.findOne({ sessionId });
  if (!session) {
    session = new ChatSession({
      sessionId,
      userId: userId || null,
      language: lang,
      messages: [],
      intent,
    });
  }

  session.language = lang;
  session.intent = intent;
  if (userId && !session.userId) session.userId = userId;
  if (escalatedToStaff) session.escalatedToStaff = true;

  session.messages.push(
    { sender: 'user', text, timestamp: new Date() },
    { sender: 'bot', text: reply, timestamp: new Date() }
  );

  await session.save();

  return {
    reply,
    intent,
    sessionId,
    language: lang,
    quickReplies: QUICK_REPLIES[lang],
    messages: session.messages,
  };
};

module.exports = { processChatMessage, QUICK_REPLIES };

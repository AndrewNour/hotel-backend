require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Room = require('./models/Room');
const Booking = require('./models/Booking');
const Review = require('./models/Review');
const Transaction = require('./models/Transaction');
const Notification = require('./models/Notification');

const ROOMS_DATA = [
  {
    roomNumber: '101',
    title: 'Grand Ocean Suite',
    titleAr: 'جناح المحيط الكبير',
    description:
      'Panoramic oceanfront suite with wraparound sunset balcony, bespoke Italian linens, freestanding soaking tub, and private butler service.',
    descriptionAr:
      'جناح فاخر بإطلالة بانورامية على البحر مع شرفة واسعة للغروب، مفروشات إيطالية فاخرة، حوض استحمام مستقل، وخدمة خادم شخصي.',
    type: 'suite',
    pricePerNight: 480,
    capacity: 3,
    sizeSqm: 78,
    bedType: 'King Bed + Daybed',
    bedTypeAr: 'سرير كينج + أريكة فاخرة',
    view: 'Direct Oceanfront',
    viewAr: 'إطلالة مباشرة على البحر',
    status: 'available',
    featured: true,
    images: ['/images/suite-ocean.jpg', '/images/hero-resort.jpg', '/images/suite-executive.jpg'],
    amenities: ['Ocean Balcony', 'Private Butler', 'King Bed', 'High-Speed Wi-Fi', 'Marble Tub', 'Espresso Bar'],
    amenitiesAr: ['شرفة بحرية', 'خادم شخصي', 'سرير كينج', 'واي فاي فائق السرعة', 'حوض رخامي', 'بار إسبريسو'],
    ratingAverage: 4.9,
    reviewsCount: 3,
  },
  {
    roomNumber: '201',
    title: 'Horizon Penthouse',
    titleAr: 'بنتهاوس هورايزون الملكي',
    description:
      'Top-floor architectural penthouse with floor-to-ceiling coastal glass, private sunset lounge, dining salon, and infinity terrace.',
    descriptionAr:
      'بنتهاوس معماري في الطابق العلوي بواجهات زجاجية كاملة على الساحل، صالة غروب خاصة، غرفة طعام وتراس فاخر.',
    type: 'penthouse',
    pricePerNight: 890,
    capacity: 4,
    sizeSqm: 145,
    bedType: '2 King Beds',
    bedTypeAr: 'سريران كينج ملكيان',
    view: '360° Coastline & Sunset',
    viewAr: 'إطلالة 360 درجة على الساحل والغروب',
    status: 'available',
    featured: true,
    images: ['/images/suite-penthouse.jpg', '/images/hero-resort.jpg', '/images/suite-ocean.jpg'],
    amenities: ['Private Terrace', 'Panoramic Glass', 'VIP Airport Transfer', 'Jacuzzi', 'Smart Home', 'Fine Minibar'],
    amenitiesAr: ['تراس خاص', 'زجاج بانورامي', 'توصيل VIP للمطار', 'جاكوزي', 'تحكم ذكي', 'ميني بار فاخر'],
    ratingAverage: 5.0,
    reviewsCount: 2,
  },
  {
    roomNumber: '301',
    title: 'Royal Beach Villa',
    titleAr: 'فيلا الشاطئ الملكية',
    description:
      'Secluded beachfront sanctuary featuring a private heated infinity plunge pool, direct white-sand access, and sun deck cabanas.',
    descriptionAr:
      'فيلا شاطئية خاصة تضم مسبح إنفينيتي دافئ خاص، وصول مباشر للشاطئ الرملي، وكبائن استرخاء فاخرة.',
    type: 'villa',
    pricePerNight: 1150,
    capacity: 6,
    sizeSqm: 210,
    bedType: '2 King + 2 Twin Beds',
    bedTypeAr: 'سريران كينج + سريران مفردان',
    view: 'Private Beachfront',
    viewAr: 'واجهة شاطئية خاصة',
    status: 'available',
    featured: true,
    images: ['/images/villa-beach.jpg', '/images/hero-resort.jpg', '/images/service-spa.jpg'],
    amenities: ['Private Pool', 'Direct Beach Access', 'Private Chef Option', 'Outdoor Shower', 'Butler 24/7', 'Cinema Lounge'],
    amenitiesAr: ['مسبح خاص', 'وصول مباشر للشاطئ', 'شيف خاص عند الطلب', 'دش خارجي', 'خادم 24/7', 'صالة سينما'],
    ratingAverage: 4.9,
    reviewsCount: 2,
  },
  {
    roomNumber: '104',
    title: 'Executive Twilight Suite',
    titleAr: 'الجناح التنفيذي الفاخر',
    description:
      'Refined contemporary suite blending deep navy and champagne gold accents, executive lounge privileges, and serene sea twilight vistas.',
    descriptionAr:
      'جناح عصري راقٍ يجمع بين الأزرق الملكي والذهبي، مع دخول مجاني لصالة رجال الأعمال وإطلالة ساحرة وقت الغروب.',
    type: 'executive',
    pricePerNight: 360,
    capacity: 2,
    sizeSqm: 62,
    bedType: 'King Bed',
    bedTypeAr: 'سرير كينج فاخر',
    view: 'Sea & Skyline View',
    viewAr: 'إطلالة على البحر والأفق',
    status: 'available',
    featured: true,
    images: ['/images/suite-executive.jpg', '/images/suite-ocean.jpg', '/images/service-dining.jpg'],
    amenities: ['Executive Lounge', 'Workspace Desk', 'Rain Shower', 'Smart TV 65"', 'Complimentary Breakfast', 'Spa Access'],
    amenitiesAr: ['صالة تنفيذية', 'مكتب عمل', 'دش مطري', 'شاشة ذكية 65 بوصة', 'إفطار مجاني', 'دخول للسبا'],
    ratingAverage: 4.8,
    reviewsCount: 1,
  },
  {
    roomNumber: '105',
    title: 'Golden Hour Deluxe Room',
    titleAr: 'غرفة ديلوكس الساعة الذهبية',
    description:
      'Warm coastal luxury room bathed in natural sunlight with private Juliet balcony, marble vanity, and curated pillow menu.',
    descriptionAr:
      'غرفة ديلوكس دافئة غنية بالضوء الطبيعي مع شرفة خاصة، حمام رخامي فاخر، وقائمة وسائد مخصصة.',
    type: 'deluxe',
    pricePerNight: 260,
    capacity: 2,
    sizeSqm: 46,
    bedType: 'Queen / King Bed',
    bedTypeAr: 'سرير كينج فاخر',
    view: 'Pool & Resort Gardens',
    viewAr: 'إطلالة على المسبح والحدائق',
    status: 'available',
    featured: false,
    images: ['/images/suite-ocean.jpg', '/images/suite-executive.jpg'],
    amenities: ['Pool View', 'Marble Bathroom', 'High-Speed Wi-Fi', 'Nespresso Machine', '24h Room Service'],
    amenitiesAr: ['إطلالة على المسبح', 'حمام رخامي', 'واي فاي سريع', 'ماكينة نسبريسو', 'خدمة غرف 24 ساعة'],
    ratingAverage: 4.7,
    reviewsCount: 1,
  },
  {
    roomNumber: '108',
    title: 'Azure Bay Corner Suite',
    titleAr: 'جناح خليج أزور الركني',
    description:
      'Dual-aspect corner suite offering uninterrupted bay panoramas, separate living salon, and evening turndown rituals.',
    descriptionAr:
      'جناح ركني بواجهتين بإطلالة مفتوحة على الخليج، صالة معيشة منفصلة، وخدمة تجهيز مسائية فاخرة.',
    type: 'suite',
    pricePerNight: 520,
    capacity: 3,
    sizeSqm: 84,
    bedType: 'King Bed',
    bedTypeAr: 'سرير كينج',
    view: 'Corner Ocean Panorama',
    viewAr: 'بانوراما ركنية على البحر',
    status: 'booked',
    featured: false,
    images: ['/images/suite-penthouse.jpg', '/images/suite-ocean.jpg'],
    amenities: ['Corner Balcony', 'Living Salon', 'Soaking Tub', 'Butler Service', 'Complimentary Spa'],
    amenitiesAr: ['شرفة ركنية', 'صالة معيشة', 'حوض استرخاء', 'خدمة خادم', 'دخول مجاني للسبا'],
    ratingAverage: 4.9,
    reviewsCount: 1,
  },
  {
    roomNumber: '204',
    title: 'Sanctuary Spa Suite',
    titleAr: 'جناح السبا والاستجمام',
    description:
      'Wellness-focused suite with private in-room steam shower, aromatherapy bar, yoga deck, and complimentary daily massage.',
    descriptionAr:
      'جناح مخصص للاسترخاء يضم حمام بخار خاص، ركن للعطور العلاجية، شرفة يوجا، وجلسة مساج مجانية يومياً.',
    type: 'suite',
    pricePerNight: 560,
    capacity: 2,
    sizeSqm: 80,
    bedType: 'King Wellness Bed',
    bedTypeAr: 'سرير كينج صحي فاخر',
    view: 'Zen Garden & Sea',
    viewAr: 'إطلالة على حديقة الزن والبحر',
    status: 'available',
    featured: false,
    images: ['/images/service-spa.jpg', '/images/suite-ocean.jpg'],
    amenities: ['Private Steam Room', 'Daily Massage', 'Yoga Terrace', 'Organic Minibar', 'Sound Therapy'],
    amenitiesAr: ['غرفة بخار خاصة', 'مساج يومي', 'تراس يوجا', 'ميني بار عضوي', 'علاج صوتي'],
    ratingAverage: 5.0,
    reviewsCount: 0,
  },
  {
    roomNumber: '206',
    title: 'Mediterranean Deluxe Twin',
    titleAr: 'غرفة ديلوكس مزدوجة متوسطية',
    description:
      'Spacious twin deluxe room designed for friends or family travelers with plush double beds and furnished garden terrace.',
    descriptionAr:
      'غرفة ديلوكس رحبة بسريرين منفصلين مثالية للعائلات والأصدقاء مع تراس مفروش يطل على الحدائق.',
    type: 'deluxe',
    pricePerNight: 290,
    capacity: 3,
    sizeSqm: 50,
    bedType: '2 Queen Beds',
    bedTypeAr: 'سريران كوين',
    view: 'Palm Courtyard',
    viewAr: 'إطلالة على فناء النخيل',
    status: 'available',
    featured: false,
    images: ['/images/suite-executive.jpg', '/images/hero-resort.jpg'],
    amenities: ['2 Queen Beds', 'Garden Terrace', 'Smart TV', 'Family Friendly', 'Breakfast Included'],
    amenitiesAr: ['سريران كوين', 'تراس حديقة', 'تلفاز ذكي', 'مناسب للعائلات', 'يشمل الإفطار'],
    ratingAverage: 4.6,
    reviewsCount: 0,
  },
  {
    roomNumber: '302',
    title: 'Sunset Infinity Villa',
    titleAr: 'فيلا إنفينيتي للغروب',
    description:
      'Architectural two-bedroom beachfront villa with cantilevered plunge pool, outdoor firepit, and dedicated villa host.',
    descriptionAr:
      'فيلا شاطئية من غرفتي نوم بمسبح إنفينيتي معلق، جلسة نار خارجية، ومضيف خاص للفيلا.',
    type: 'villa',
    pricePerNight: 1290,
    capacity: 5,
    sizeSqm: 235,
    bedType: '2 King Beds',
    bedTypeAr: 'سريران كينج ملكيان',
    view: 'Unobstructed Sunset Beach',
    viewAr: 'إطلالة مفتوحة على شاطئ الغروب',
    status: 'booked',
    featured: false,
    images: ['/images/villa-beach.jpg', '/images/suite-penthouse.jpg'],
    amenities: ['Infinity Plunge Pool', 'Outdoor Firepit', 'Dedicated Host', 'Private Dining Deck', 'Beach Cabana'],
    amenitiesAr: ['مسبح إنفينيتي خاص', 'جلسة نار خارجية', 'مضيف خاص', 'منصة طعام خاصة', 'كابينة شاطئية'],
    ratingAverage: 5.0,
    reviewsCount: 0,
  },
  {
    roomNumber: '110',
    title: 'Ambassador Executive Suite',
    titleAr: 'جناح السفير التنفيذي',
    description:
      'Designed for diplomats and executives with private boardroom alcove, panoramic coastal terrace, and priority concierge.',
    descriptionAr:
      'مصمم لكبار الشخصيات ورجال الأعمال مع ركن اجتماعات خاص، شرفة ساحلية بانورامية، وكونسيرج بأولوية.',
    type: 'executive',
    pricePerNight: 440,
    capacity: 2,
    sizeSqm: 74,
    bedType: 'King Bed',
    bedTypeAr: 'سرير كينج',
    view: 'Marina & Ocean View',
    viewAr: 'إطلالة على المارينا والبحر',
    status: 'available',
    featured: false,
    images: ['/images/suite-executive.jpg', '/images/suite-penthouse.jpg'],
    amenities: ['Private Meeting Nook', 'Fast Fiber Wi-Fi', 'Executive Lounge', 'Pressing Service', 'Airport Sedan'],
    amenitiesAr: ['ركن اجتماعات خاص', 'إنترنت فايبر سريع', 'صالة تنفيذية', 'كي ملابس مجاني', 'سيارة للمطار'],
    ratingAverage: 4.8,
    reviewsCount: 0,
  },
  {
    roomNumber: '209',
    title: 'Imperial Sky Penthouse',
    titleAr: 'البنتهاوس السماوي الإمبراطوري',
    description:
      'Our crown jewel featuring double-height ceilings, private wine & espresso bar, grand terrace, and sunset dining.',
    descriptionAr:
      'جوهرة المنتجع بأسقف مزدوجة الارتفاع، بار إسبريسو فاخر، تراس كبير، وعشاء خاص على إطلالة الغروب.',
    type: 'penthouse',
    pricePerNight: 980,
    capacity: 4,
    sizeSqm: 168,
    bedType: '2 King Beds',
    bedTypeAr: 'سريران كينج',
    view: 'Panoramic Sky & Ocean',
    viewAr: 'إطلالة سماوية وبحرية بانورامية',
    status: 'maintenance',
    featured: false,
    images: ['/images/suite-penthouse.jpg', '/images/service-dining.jpg'],
    amenities: ['Double-Height Salon', 'Private Terrace', 'Personal Concierge', 'Marble Jacuzzi', 'Fine Dining Room'],
    amenitiesAr: ['صالة بأسقف عالية', 'تراس خاص', 'كونسيرج شخصي', 'جاكوزي رخامي', 'غرفة طعام فاخرة'],
    ratingAverage: 4.9,
    reviewsCount: 0,
  },
  {
    roomNumber: '112',
    title: 'Coastal Breeze Deluxe',
    titleAr: 'غرفة نسيم الساحل الديلوكس',
    description:
      'Airy coastal retreat with woven natural textures, sunset-facing terrace, and effortless access to the infinity pool.',
    descriptionAr:
      'ملاذ ساحلي مريح بتصميم طبيعي أنيق، شرفة تطل على الغروب، ووصول سهل للمسبح اللامتناهي.',
    type: 'deluxe',
    pricePerNight: 240,
    capacity: 2,
    sizeSqm: 44,
    bedType: 'King Bed',
    bedTypeAr: 'سرير كينج',
    view: 'Partial Ocean View',
    viewAr: 'إطلالة جزئية على البحر',
    status: 'available',
    featured: false,
    images: ['/images/suite-ocean.jpg', '/images/hero-resort.jpg'],
    amenities: ['Sunset Balcony', 'Walk-in Rain Shower', 'Smart Controls', 'Mini Bar', 'Daily Breakfast'],
    amenitiesAr: ['شرفة للغروب', 'دش مطري واسع', 'تحكم ذكي', 'ميني بار', 'إفطار يومي'],
    ratingAverage: 4.7,
    reviewsCount: 0,
  },
];

const REVIEWS_DATA = [
  {
    authorName: 'Andrew Nour',
    authorAvatar: 'https://i.pravatar.cc/150?img=11',
    rating: 5,
    sentimentLabel: 'Very Good',
    comment: 'An extraordinary oceanfront sanctuary! The golden-hour infinity pool and warm hospitality exceeded every expectation.',
  },
  {
    authorName: 'Sarah Mansour',
    authorAvatar: 'https://i.pravatar.cc/150?img=5',
    rating: 5,
    sentimentLabel: 'Excellent',
    comment: 'إقامة لا تُنسى في جناح المحيط الكبير. النظافة، الخدمة اللحظية، والإفطار المطل على البحر فوق الممتاز!',
  },
  {
    authorName: 'Daniel Carter',
    authorAvatar: 'https://i.pravatar.cc/150?img=12',
    rating: 4,
    sentimentLabel: 'Very Good',
    comment: 'Stunning penthouse architecture and super fast digital concierge. Booking took less than a minute.',
  },
  {
    authorName: 'Nadia Al-Hassan',
    authorAvatar: 'https://i.pravatar.cc/150?img=9',
    rating: 5,
    sentimentLabel: 'Excellent',
    comment: 'السبا الحراري وجلسات الاسترخاء عالمية بكل معنى الكلمة، والطاقم ودود للغاية ويهتم بأدق التفاصيل.',
  },
  {
    authorName: 'Marcus Bennett',
    authorAvatar: 'https://i.pravatar.cc/150?img=14',
    rating: 5,
    sentimentLabel: 'Excellent',
    comment: 'Royal Beach Villa gave our family total privacy with a heated plunge pool right on the sand. Pure magic.',
  },
  {
    authorName: 'Youssef Karim',
    authorAvatar: 'https://i.pravatar.cc/150?img=33',
    rating: 4,
    sentimentLabel: 'Very Good',
    comment: 'المطعم الفاخر المطل على البحر يقدم أطباقاً رائعة وقت الغروب. بالتأكيد سنعود في الصيف القادم.',
  },
  {
    authorName: 'Elena Rossi',
    authorAvatar: 'https://i.pravatar.cc/150?img=47',
    rating: 5,
    sentimentLabel: 'Excellent',
    comment: 'Timeless elegance in every corner—from the champagne-gold lighting to the attentive reception staff.',
  },
  {
    authorName: 'Omar Farouk',
    authorAvatar: 'https://i.pravatar.cc/150?img=53',
    rating: 5,
    sentimentLabel: 'Very Good',
    comment: 'أفضل فندق أقمت فيه لرحلة عمل واستجمام. الجناح التنفيذي مريح جداً والإنترنت سريع للغاية.',
  },
  {
    authorName: 'Claire Moreau',
    authorAvatar: 'https://i.pravatar.cc/150?img=23',
    rating: 4,
    sentimentLabel: 'Very Good',
    comment: 'Loved the live room availability and smooth check-in. The views from the balcony are breathtaking.',
  },
  {
    authorName: 'Layla Haddad',
    authorAvatar: 'https://i.pravatar.cc/150?img=32',
    rating: 5,
    sentimentLabel: 'Excellent',
    comment: 'فخامة حقيقية وهدوء رائع. أنصح الجميع بتجربة جناح السبا والاستمتاع بساعة الغروب الذهبية.',
  },
];

const addDays = (base, days) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
};

const ensureAdminUser = async () => {
  const salt = await bcrypt.genSalt(10);
  const adminPasswordHash = await bcrypt.hash('123456', salt);

  let admin = await User.findOne({ $or: [{ username: 'admin' }, { email: 'admin@grandhorizon.com' }] });
  if (!admin) {
    admin = await User.create({
      name: 'Hotel Administrator',
      username: 'admin',
      email: 'admin@grandhorizon.com',
      passwordHash: adminPasswordHash,
      phone: '+1 (800) 555-0100',
      avatar: 'https://i.pravatar.cc/150?img=68',
      role: 'admin',
    });
    console.log('Admin account created -> user: admin / pass: 123456');
  } else {
    // Ensure admin credentials strictly match requested user:admin / pass:123456
    admin.username = 'admin';
    admin.role = 'admin';
    const isMatch = await bcrypt.compare('123456', admin.passwordHash);
    if (!isMatch) {
      admin.passwordHash = adminPasswordHash;
    }
    await admin.save();
  }
  return admin;
};

const ensureDemoGuestAndBackfillPayments = async () => {
  const salt = await bcrypt.genSalt(10);
  const guestHash = await bcrypt.hash('123456', salt);

  // Guarantee guest account: user: andrew / pass: 123456 (without overwriting their avatar or custom profile)
  let andrew = await User.findOne({ $or: [{ username: 'andrew' }, { email: 'andrew@grandhorizon.com' }, { email: 'andrew@aureliaresort.com' }] });
  if (!andrew) {
    andrew = await User.create({
      name: 'Andrew Nour',
      username: 'andrew',
      email: 'andrew@aureliaresort.com',
      passwordHash: guestHash,
      phone: '+20 100 234 5678',
      avatar: '',
      role: 'guest',
    });
  } else if (andrew.username !== 'andrew') {
    andrew.username = 'andrew';
    await andrew.save();
  }

  // Backfill paidAmount & remainingAmount on any bookings missing those fields
  const bookingsToFix = await Booking.find({
    $or: [{ paidAmount: { $exists: false } }, { remainingAmount: { $exists: false } }],
  });
  for (const b of bookingsToFix) {
    const total = Number(b.totalPrice || 0);
    if (b.paymentStatus === 'paid') {
      b.paidAmount = total;
      b.remainingAmount = 0;
    } else if (b.paymentStatus === 'pending') {
      b.paidAmount = 0;
      b.remainingAmount = total;
    } else {
      b.paidAmount = 0;
      b.remainingAmount = 0;
    }
    await b.save();
  }
};

const seedDatabaseIfEmpty = async () => {
  try {
    await ensureAdminUser();
    await ensureDemoGuestAndBackfillPayments();

    // Only seed hotel rooms if the rooms collection is completely empty (do NOT re-seed dummy users/reviews/bookings)
    const roomsCount = await Room.countDocuments();
    if (roomsCount === 0) {
      const rooms = await Room.insertMany(ROOMS_DATA);
      console.log(`Seeded ${rooms.length} luxury rooms & suites.`);
    }
  } catch (error) {
    console.error('Seeding error:', error.message);
  }
};

// Allow running directly via `npm run seed`
if (require.main === module) {
  connectDB().then(async () => {
    await seedDatabaseIfEmpty();
    console.log('Database seed complete.');
    process.exit(0);
  });
}

module.exports = { seedDatabaseIfEmpty, ensureAdminUser };

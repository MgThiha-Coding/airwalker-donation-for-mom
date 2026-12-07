export const name = 'Daw Thin Thin Khaing';
export const school = 'ကန်ပတ်လည်ကျောင်း';
export const siteUrl = 'https://thinthinkhaing.com';
export const schoolMap = {
  link: 'https://maps.app.goo.gl/TRgVX9TtCrgFAiy46',
  embed: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3700.304218728677!2d96.1066637!3d21.9612843!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x30cb6d0ba7327973%3A0xbd1bfd5ab1a9b9ec!2z4YCZ4YCf4YCs4YCA4YCU4YC64YCV4YCQ4YC64YCc4YCK4YC64YCA4YC74YCx4YCs4YCE4YC64YC44YCQ4YCt4YCv4YCA4YC6!5e0!3m2!1sen!2smm!4v1796646292290!5m2!1sen!2smm',
};

export const languages = [
  {
    code: 'my', label: 'မြန်မာ', path: '/', file: 'index.html', ogLocale: 'my_MM',
    fitness: { path: '/air-walker', file: 'air-walker.html' },
  },
  {
    code: 'en', label: 'English', path: '/en', file: 'en.html', ogLocale: 'en_US',
    fitness: { path: '/en/air-walker', file: 'en/air-walker.html' },
  },
];

export const chapters = [
  { key: 'help', id: 'asking-for-help', date: '2026-11-23' },
  { key: 'goodbye', id: 'goodbye', date: '2026-11-24' },
  { key: 'gift', id: 'the-gift', date: '2026-12-07' },
  { key: 'health', id: 'health' },
  { key: 'gratitude', id: 'gratitude' },
];

// Portrait files are served from public. Donation album files are copied from src.
export const portrait = null;

export const donationAlbum = [
  {
    src: '/album/airwalker1.jpg',
    width: 1280,
    height: 960,
    alt: {
      my: 'နေဝင်ချိန် ရေကန်ဘေးမှာ တပ်ဆင်ထားတဲ့ Air Walker',
      en: 'The installed Air Walker beside the pond at sunset',
    },
  },
  {
    src: '/album/airwalker2.jpg',
    width: 960,
    height: 1280,
    alt: {
      my: 'Air Walker ရဲ့ အဖြူရောင်ဘောင်နဲ့ လိမ္မော်ရောင်ခြေနင်းတွေကို ဘေးဘက်က မြင်ရပုံ',
      en: 'Side view of the Air Walker’s white frame and orange pedals',
    },
  },
  {
    src: '/album/airwalker4.jpg',
    width: 960,
    height: 1280,
    alt: {
      my: 'တပ်ဆင်ထားတဲ့ Air Walker ကို တစ်ဖက်စွန်းကနေ မြင်ရပုံ',
      en: 'The installed Air Walker viewed from the opposite end',
    },
  },
  {
    src: '/album/airwalker3.jpg',
    width: 960,
    height: 1280,
    alt: {
      my: 'Air Walker မှာ ကပ်ထားတဲ့ အမှတ်တရ QR ဆိုင်းဘုတ်ကို အနီးကပ် မြင်ရပုံ',
      en: 'Close-up of the memorial QR plaque on the Air Walker',
    },
  },
];

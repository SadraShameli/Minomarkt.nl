import type { Locale } from '@minomarkt/shared/values/locale';

interface MeasuringWords {
    readonly added: string;
    readonly before: string;
    readonly after: string;
}

export const MEASURING_WORDS: Readonly<Record<Locale, MeasuringWords>> = {
    nl: {
        added: 'Cloudflare meet ook zonder cookies hoe snel onze pagina’s laden en hoe vaak ze worden bezocht. Die meting wordt niet gebruikt om iemand te volgen.',
        before: 'Andere statistieken starten pas na je toestemming.',
        after: 'Andere statistieken starten pas na je toestemming, behalve de meting van Cloudflare zonder cookies.',
    },
    en: {
        added: 'Cloudflare also measures, without cookies, how fast our pages load and how often they are visited. This is not used to follow anybody.',
        before: 'Other statistics only start after your consent.',
        after: 'Other statistics only start after your consent, except Cloudflare’s measurement without cookies.',
    },
    de: {
        added: 'Cloudflare misst außerdem ohne Cookies, wie schnell unsere Seiten laden und wie oft sie besucht werden. Damit wird niemand verfolgt.',
        before: 'Andere Statistiken starten erst nach deiner Einwilligung.',
        after: 'Andere Statistiken starten erst nach deiner Einwilligung, außer der Messung von Cloudflare ohne Cookies.',
    },
    tr: {
        added: 'Cloudflare ayrıca sayfalarımızın ne kadar hızlı yüklendiğini ve ne sıklıkla ziyaret edildiğini çerez kullanmadan ölçer. Bu ölçüm kimseyi takip etmek için kullanılmaz.',
        before: 'Diğer istatistikler ancak iznin olunca başlar.',
        after: 'Cloudflare’in çerezsiz ölçümü dışındaki istatistikler ancak iznin olunca başlar.',
    },
    pl: {
        added: 'Cloudflare mierzy też bez plików cookie, jak szybko ładują się nasze strony i jak często są odwiedzane. Pomiar nie służy do śledzenia nikogo.',
        before: 'Inne statystyki ruszają dopiero po Twojej zgodzie.',
        after: 'Inne statystyki ruszają dopiero po Twojej zgodzie, z wyjątkiem pomiaru Cloudflare bez plików cookie.',
    },
    uk: {
        added: 'Cloudflare також без cookie вимірює, як швидко завантажуються наші сторінки та як часто їх відвідують. Ці дані не використовуються, щоб стежити за кимось.',
        before: 'Інша статистика запускається лише після вашої згоди.',
        after: 'Інша статистика запускається лише після вашої згоди, крім вимірювання Cloudflare без cookie.',
    },
    ar: {
        added: 'تقيس Cloudflare أيضًا، دون ملفات ارتباط، سرعة تحميل صفحاتنا وعدد زياراتها. ولا يُستخدم هذا القياس لتتبّع أحد.',
        before: 'ولا تبدأ الإحصاءات الأخرى إلا بعد موافقتك.',
        after: 'ولا تبدأ الإحصاءات الأخرى إلا بعد موافقتك، باستثناء قياس Cloudflare دون ملفات ارتباط.',
    },
    fa: {
        added: 'Cloudflare همچنین بدون کوکی اندازه می‌گیرد که صفحه‌های ما چقدر سریع بارگذاری می‌شوند و چند بار بازدید می‌شوند. از این اندازه‌گیری برای دنبال کردن کسی استفاده نمی‌شود.',
        before: 'بقیه آمار فقط بعد از رضایت شما شروع می‌شود.',
        after: 'بقیه آمار فقط بعد از رضایت شما شروع می‌شود، به‌جز اندازه‌گیری بدون کوکی Cloudflare.',
    },
};

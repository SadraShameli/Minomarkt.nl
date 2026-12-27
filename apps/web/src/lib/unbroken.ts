const FIXED_SPACE = '\u00A0';
const WORD_JOINER = '\u2060';

const DAYS = [
    'maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|ma|di|wo|do|vr|za|zo',
    'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday',
    'Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag',
    'الإثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت|الأحد',
    'یکشنبه|دوشنبه|سه\u200Cشنبه|چهارشنبه|پنجشنبه|جمعه|شنبه',
    'poniedziałek|wtorek|środa|czwartek|piątek|sobota|niedziela',
    'понеділок|вівторок|середа|четвер|п’ятниця|субота|неділя',
].join('|');
const MONTHS = [
    'januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december',
    'January|February|March|May|June|July|August|October',
    'Januar|Februar|März|Mai|Dezember',
    'Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık',
    'يناير|فبراير|مارس|أبريل|ماي|يونيو|يوليوز|غشت|شتنبر|أكتوبر|نونبر|دجنبر',
    'ژانویه|فوریه|مارس|آپریل|می|جون|جولای|آگوست|سپتامبر|اکتبر|نوامبر|دسامبر',
    'stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia',
    'січня|лютого|березня|квітня|травня|червня|липня|серпня|вересня|жовтня|листопада|грудня',
].join('|');

const FOR = 'voor|for|für|برای|dla|для';
const BETWEEN_TIMES =
    'tot|en|to|until|and|bis|und|ile|ve|إلى|حتى|و|تا|do|i|до|і|та';
const HOUR = 'uur|Uhr';
const READING = 'lezen|read|Lesezeit|okuma|قراءة|مطالعه|czytania|читання';

const WORD_START = String.raw`(?<![\p{L}\p{N}_])`;
const WORD_END = String.raw`(?![\p{L}\p{N}_])`;

const SPACES_THAT_HOLD: readonly RegExp[] = [
    /(?<=(?<![\d.,:])\d{1,4}) (?=\p{L})/gu,
    new RegExp(`(?<=${WORD_START}(?:${FOR})) (?=\\d{1,2}\\b)`, 'gu'),
    new RegExp(
        `(?<=\\d:\\d\\d) (?=(?:${BETWEEN_TIMES}|${HOUR})${WORD_END})`,
        'gu',
    ),
    new RegExp(
        `(?<=\\d:\\d\\d\u00A0(?:${BETWEEN_TIMES})) (?=\\d{1,2}:\\d\\d)`,
        'gu',
    ),
    new RegExp(`(?<=\\d\u00A0min\\.?) (?=(?:${READING})${WORD_END})`, 'giu'),
    new RegExp(`(?<=(?<!\\d)\\d{1,2}\\.) (?=(?:${MONTHS})${WORD_END})`, 'giu'),
    /(?<=\S) (?=· )/gu,
    /(?<=[a-z]\u00A0·) (?=\d{1,2}:\d\d)/gu,
    new RegExp(`(?<=${WORD_START}(?:${DAYS}),?) (?=\\d{1,2}\\b)`, 'giu'),
    new RegExp(`(?<=${WORD_START}(?:${MONTHS})) (?=\\d{4}\\b)`, 'giu'),
    /(?<=plein|straat|laan|weg) (?=\d)/gu,
    /(?<=\b0\d{2}) (?=\d{3} \d{4}\b)/gu,
    /(?<=\b0\d{2}\u00A0\d{3}) (?=\d{4}\b)/gu,
    /(?<=\b06) (?=\d{4} \d{4}\b)/gu,
    /(?<=\b06\u00A0\d{4}) (?=\d{4}\b)/gu,
    new RegExp(`(?<=${WORD_START}De) (?=Mare${WORD_END})`, 'gu'),
];

const COLA_HYPHEN = new RegExp(
    `(?<=${WORD_START}Coca-)(?=Cola${WORD_END})`,
    'gu',
);
const NEEDS_JOINING = /\d|De Mare|Coca-Cola/;

export function unbroken(text: string): string {
    if (!NEEDS_JOINING.test(text)) {
        return text;
    }
    return SPACES_THAT_HOLD.reduce(
        (joined, space) => joined.replace(space, () => FIXED_SPACE),
        text,
    ).replace(COLA_HYPHEN, () => WORD_JOINER);
}

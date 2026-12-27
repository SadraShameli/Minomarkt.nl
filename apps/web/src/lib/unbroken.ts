const FIXED_SPACE = '\u00A0';
const WORD_JOINER = '\u2060';

const DAYS =
    'maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|ma|di|wo|do|vr|za|zo';
const MONTHS =
    'januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december';

const WORD_START = String.raw`(?<![\p{L}\p{N}_])`;

const SPACES_THAT_HOLD: readonly RegExp[] = [
    /(?<=(?<![\d.,:])\d{1,4}) (?=\p{L})/gu,
    new RegExp(`(?<=${WORD_START}voor) (?=\\d{1,2}\\b)`, 'gu'),
    /(?<=\d:\d\d) (?=(?:tot|en|uur)(?![\p{L}\p{N}_]))/gu,
    /(?<=\d:\d\d\u00A0(?:tot|en)) (?=\d{1,2}:\d\d)/gu,
    /(?<=\d\u00A0min) (?=lezen(?![\p{L}\p{N}_]))/gu,
    /(?<=\S) (?=· )/gu,
    /(?<=[a-z]\u00A0·) (?=\d{1,2}:\d\d)/gu,
    new RegExp(`(?<=${WORD_START}(?:${DAYS})) (?=\\d{1,2}\\b)`, 'giu'),
    new RegExp(`(?<=${WORD_START}(?:${MONTHS})) (?=\\d{4}\\b)`, 'giu'),
    /(?<=plein|straat|laan|weg) (?=\d)/gu,
    /(?<=\b0\d{2}) (?=\d{3} \d{4}\b)/gu,
    /(?<=\b0\d{2}\u00A0\d{3}) (?=\d{4}\b)/gu,
    /(?<=\b06) (?=\d{4} \d{4}\b)/gu,
    /(?<=\b06\u00A0\d{4}) (?=\d{4}\b)/gu,
    new RegExp(
        String.raw`(?<=${WORD_START}De) (?=Mare(?![\p{L}\p{N}_]))`,
        'gu',
    ),
];

const COLA_HYPHEN = new RegExp(
    String.raw`(?<=${WORD_START}Coca-)(?=Cola(?![\p{L}\p{N}_]))`,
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

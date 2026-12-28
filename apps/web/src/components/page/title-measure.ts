const LONGEST_NORMAL_TITLE = 18;
const LONGEST_NORMAL_WORD = 13;

const SOFT_HYPHEN = '\u00AD';
const FIXED_SPACE = '\u00A0';
const FIXED_HYPHEN = '\u2011';

const WORD_BREAKS = /[\s-]+/u;
const NARROW_LETTERS = /[ijlıİіїا]/gi;
const WIDE_LETTERS = /[mwжмшщюф]/gi;
const AMOUNT_OF_PEOPLE =
    / (?:(?:voor|for|für|برای|dla|для|لـ) ?\d{1,2}(?: \p{L}+)?|\d{1,2} kişilik)$/u;
const EMAIL_HYPHEN = /(?<![\p{L}\p{N}_])(e)-(?=mail|posta)/giu;

export interface TitleMeasure {
    readonly endsWithAmount: boolean;
    readonly isLong: boolean;
    readonly longestLine: number;
    readonly longestWord: number;
}

function lettersIn(text: string): number {
    return Array.from(text).length;
}

function widthOf(text: string): number {
    return (
        lettersIn(text) -
        0.5 * (text.match(NARROW_LETTERS)?.length ?? 0) +
        0.75 * (text.match(WIDE_LETTERS)?.length ?? 0)
    );
}

function longestOfTwoLines(title: string): number {
    const words = title.split(' ');
    const splits = words.map((_, place) =>
        Math.max(
            widthOf(words.slice(0, place + 1).join(' ')),
            widthOf(words.slice(place + 1).join(' ')),
        ),
    );
    return Math.max(1, Math.min(...splits));
}

export function wholeEmailWord(text: string): string {
    return text.replace(
        EMAIL_HYPHEN,
        (_, letter: string) => `${letter}${FIXED_HYPHEN}`,
    );
}

export function hasSoftHyphen(title: string): boolean {
    return title.includes(SOFT_HYPHEN);
}

export function keepAmountTogether(title: string): string {
    return title.replace(
        AMOUNT_OF_PEOPLE,
        (amount) => ` ${amount.trimStart().replaceAll(' ', () => FIXED_SPACE)}`,
    );
}

export function measureTitle(title: string): TitleMeasure {
    const words = wholeEmailWord(title.replaceAll(SOFT_HYPHEN, ''))
        .split(WORD_BREAKS)
        .filter(Boolean);

    return {
        endsWithAmount: AMOUNT_OF_PEOPLE.test(title),
        isLong:
            lettersIn(words.join(' ')) > LONGEST_NORMAL_TITLE ||
            words.some((word) => lettersIn(word) > LONGEST_NORMAL_WORD),
        longestLine: longestOfTwoLines(title),
        longestWord: Math.max(1, ...words.map(widthOf)),
    };
}

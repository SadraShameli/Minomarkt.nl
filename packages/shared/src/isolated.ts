import { Direction, directionOf, type Locale } from './values/locale.ts';

const START: Readonly<Record<Direction, string>> = {
    [Direction.LeftToRight]: '\u2066',
    [Direction.RightToLeft]: '\u2067',
};
const BY_FIRST_LETTER = '\u2068';
const END = '\u2069';
const RIGHT_TO_LEFT_LETTER = /\p{Script=Arabic}/u;

export function directionOfText(text: string): Direction {
    return RIGHT_TO_LEFT_LETTER.test(text)
        ? Direction.RightToLeft
        : Direction.LeftToRight;
}

function isolatedLine(line: string, locale: Locale): string {
    const direction = directionOfText(line);
    const isAsLocale =
        directionOf(locale) === Direction.LeftToRight &&
        direction === Direction.LeftToRight;
    if (line === '' || isAsLocale) {
        return line;
    }
    const start =
        directionOf(locale) === Direction.LeftToRight
            ? BY_FIRST_LETTER
            : START[direction];
    return `${start}${line}${END}`;
}

export function isolated(text: string, locale: Locale): string {
    return text
        .split('\n')
        .map((line) => isolatedLine(line, locale))
        .join('\n');
}

import { Direction, directionOf, type Locale } from './values/locale.ts';

const START: Readonly<Record<Direction, string>> = {
    [Direction.LeftToRight]: '\u2066',
    [Direction.RightToLeft]: '\u2067',
};
const END = '\u2069';
const RIGHT_TO_LEFT_LETTER = /\p{Script=Arabic}/u;

export function directionOfText(text: string): Direction {
    return RIGHT_TO_LEFT_LETTER.test(text)
        ? Direction.RightToLeft
        : Direction.LeftToRight;
}

export function isolated(text: string, locale: Locale): string {
    return directionOf(locale) === Direction.RightToLeft && text !== ''
        ? `${START[directionOfText(text)]}${text}${END}`
        : text;
}

import { Direction, directionOf, type Locale } from './values/locale.ts';

const START = '\u2068';
const END = '\u2069';

export function isolated(text: string, locale: Locale): string {
    return directionOf(locale) === Direction.RightToLeft && text !== ''
        ? `${START}${text}${END}`
        : text;
}

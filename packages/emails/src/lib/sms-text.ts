const SIMPLE =
    '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const COUNTS_TWICE = '^{}[~]|€\\';
const REPLACED = new Map([
    ['‘', "'"],
    ['’', "'"],
    ['“', '"'],
    ['”', '"'],
    ['–', '-'],
    ['—', '-'],
    ['…', '...'],
    ['\u00A0', ' '],
    ['ı', 'i'],
    ['ł', 'l'],
    ['Ł', 'L'],
]);

const SIMPLE_SIZES = { one: 160, more: 153 } as const;
const OTHER_SIZES = { one: 70, more: 67 } as const;

const LONGEST_NAME = 40;

export const MOST_PARTS = 3;

function isSimple(text: string): boolean {
    return Array.from(text).every(
        (letter) => SIMPLE.includes(letter) || COUNTS_TWICE.includes(letter),
    );
}

export function simpleLetters(text: string): string {
    return Array.from(text.normalize('NFC'), (letter) => {
        const replaced = REPLACED.get(letter) ?? letter;
        const bare = replaced.normalize('NFD').replaceAll(/\p{M}/gu, '');
        return isSimple(replaced) || !isSimple(bare) ? replaced : bare;
    }).join('');
}

export function countParts(text: string): number {
    const simple = isSimple(text);
    const sizes = simple ? SIMPLE_SIZES : OTHER_SIZES;
    const length = simple
        ? Array.from(text).reduce(
              (sum, letter) => sum + (COUNTS_TWICE.includes(letter) ? 2 : 1),
              0,
          )
        : text.length;

    return length <= sizes.one ? 1 : Math.ceil(length / sizes.more);
}

export function fitsSms(text: string): boolean {
    return countParts(simpleLetters(text)) <= MOST_PARTS;
}

export function firstThatFits(texts: readonly string[]): string {
    return simpleLetters(texts.find(fitsSms) ?? texts.at(-1) ?? '');
}

export function nameBeside(name: string, text: string): string {
    const simple = simpleLetters(name).trim();

    return isSimple(simple) || !isSimple(simpleLetters(text))
        ? Array.from(simple).slice(0, LONGEST_NAME).join('').trim()
        : '';
}

export function shortenToFit(
    text: string,
    write: (part: string, isShortened: boolean) => string,
): string {
    const whole = write(text, false);
    if (fitsSms(whole)) {
        return simpleLetters(whole);
    }

    const letters = Array.from(text);
    while (letters.length > 0 && !fitsSms(write(letters.join(''), true))) {
        letters.pop();
    }
    return simpleLetters(write(letters.join('').trimEnd(), true));
}

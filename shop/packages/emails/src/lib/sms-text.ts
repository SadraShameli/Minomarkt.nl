const SIMPLE =
    '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const COUNTS_TWICE = '^{}\\[~]|€';
const REPLACED = new Map([
    ['‘', "'"],
    ['’', "'"],
    ['“', '"'],
    ['”', '"'],
    ['–', '-'],
    ['—', '-'],
    ['…', '...'],
    ['\u00A0', ' '],
]);

const SIMPLE_SIZES = { one: 160, more: 153 } as const;
const OTHER_SIZES = { one: 70, more: 67 } as const;

const LONGEST_NAME = 40;

export const MOST_PARTS = 3;

function isSimple(text: string): boolean {
    return [...text].every(
        (letter) => SIMPLE.includes(letter) || COUNTS_TWICE.includes(letter),
    );
}

export function simpleLetters(text: string): string {
    return [...text.normalize('NFC')]
        .map((letter) => {
            const replaced = REPLACED.get(letter) ?? letter;
            const bare = replaced.normalize('NFD').replace(/\p{M}/gu, '');
            return isSimple(replaced) || !isSimple(bare) ? replaced : bare;
        })
        .join('');
}

export function countParts(text: string): number {
    const simple = isSimple(text);
    const sizes = simple ? SIMPLE_SIZES : OTHER_SIZES;
    const length = simple
        ? [...text].reduce(
              (sum, letter) => sum + (COUNTS_TWICE.includes(letter) ? 2 : 1),
              0,
          )
        : text.length;

    return length <= sizes.one ? 1 : Math.ceil(length / sizes.more);
}

export function greeting(name: string): string {
    const simple = simpleLetters(name).trim();

    return simple !== '' && isSimple(simple)
        ? `Hallo ${simple.slice(0, LONGEST_NAME).trim()}!`
        : 'Hallo!';
}

export function shortenToFit(
    text: string,
    write: (part: string, isShortened: boolean) => string,
): string {
    const whole = write(text, false);
    if (countParts(whole) <= MOST_PARTS) {
        return whole;
    }

    const letters = [...text];
    while (
        letters.length > 0 &&
        countParts(write(letters.join(''), true)) > MOST_PARTS
    ) {
        letters.pop();
    }
    return write(letters.join('').trimEnd(), true);
}

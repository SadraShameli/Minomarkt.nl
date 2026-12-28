const FEWEST_DIGITS = 4;
const PHONE_CHARACTERS = /^\+?[\d\s()./-]+$/;
const COUNTRY_OR_ZERO = /^(?:\+31|0031)0?|^0/;

export function escapeLike(text: string): string {
    return text.replaceAll(/[\\%_]/g, String.raw`\$&`);
}

export function phoneDigitsIn(text: string): string | null {
    if (!PHONE_CHARACTERS.test(text)) {
        return null;
    }
    const digits = text
        .replace('(0)', '')
        .replaceAll(/[^\d+]/g, '')
        .replace(COUNTRY_OR_ZERO, '')
        .replaceAll(/\D/g, '');
    return digits.length >= FEWEST_DIGITS ? digits : null;
}

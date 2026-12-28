export const DUTCH_POSTCODE = /^\d{4}[A-Z]{2}$/;
const SPACES = /\s+/g;

export function cleanPostcode(typed: string): string {
    return typed.replaceAll(SPACES, '').toUpperCase();
}

export function isPostcode(typed: string): boolean {
    return DUTCH_POSTCODE.test(cleanPostcode(typed));
}

export function shownPostcode(stored: string): string {
    const postcode = cleanPostcode(stored);
    return DUTCH_POSTCODE.test(postcode)
        ? `${postcode.slice(0, 4)} ${postcode.slice(4)}`
        : stored;
}

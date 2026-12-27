import parsePhoneNumber from 'libphonenumber-js';

const SERVICE_NUMBER = /^\+31(?:800|9)/;

export function cleanPhone(input: string): string | null {
    const phone = parsePhoneNumber(input.trim(), {
        defaultCountry: 'NL',
        extract: false,
    });
    return phone?.isValid() && !SERVICE_NUMBER.test(phone.number)
        ? phone.number
        : null;
}

export function isPhone(input: string): boolean {
    return cleanPhone(input) !== null;
}

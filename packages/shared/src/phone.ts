import parsePhoneNumber from 'libphonenumber-js';

export function cleanPhone(input: string): string | null {
    const phone = parsePhoneNumber(input.trim(), {
        defaultCountry: 'NL',
        extract: false,
    });
    return phone?.isValid() ? phone.number : null;
}

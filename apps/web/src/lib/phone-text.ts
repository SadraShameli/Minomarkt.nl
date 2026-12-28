const COUNTRY = /^\+31/;
const NOT_A_DIGIT = /\D/g;
const MOBILE = /^(06)(\d{4})(\d{4})$/;
const FIXED_LINE = /^(\d{3})(\d{3})(\d{4})$/;

export function phoneText(phone: string): string {
    const national = phone.replace(COUNTRY, '0');
    if (national.startsWith('+')) {
        return phone;
    }
    const digits = national.replaceAll(NOT_A_DIGIT, '');
    const groups = MOBILE.exec(digits) ?? FIXED_LINE.exec(digits);
    return groups === null ? phone : groups.slice(1).join(' ');
}

import { personKeys } from '~/lib/person-key';

const EMAIL = /[A-Za-z0-9_'+\-.]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;
const PHONE = /[+(\d][\d\s()./-]{6,}\d/g;
const SPACES = /\s+/;

function textsIn(value: unknown): string[] {
    if (typeof value === 'string') {
        return [value];
    }
    return typeof value === 'object' && value !== null
        ? Object.values(value).flatMap(textsIn)
        : [];
}

function emailsIn(text: string): string[] {
    const found = text.match(EMAIL) ?? [];
    return [
        ...found,
        ...found.map((email) => email.replace(/^'+/, '')),
        ...text.split(SPACES).filter((word) => word.includes('@')),
    ];
}

function phonesIn(text: string): string[] {
    return (text.match(PHONE) ?? []).flatMap((phone) => [
        phone,
        ...phone.split(SPACES),
    ]);
}

export function peopleIn(...content: readonly unknown[]): string[] {
    const texts = content.flatMap(textsIn);
    const keys = [
        ...texts
            .flatMap(emailsIn)
            .map((email) => personKeys({ email }).emailKey),
        ...texts
            .flatMap(phonesIn)
            .map((phone) => personKeys({ phone }).phoneKey),
    ];
    return [...new Set(keys.filter((key) => key !== undefined))];
}

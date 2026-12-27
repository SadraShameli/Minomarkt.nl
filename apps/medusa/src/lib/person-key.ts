import { createHmac } from 'node:crypto';

import { cleanPhone } from '@minomarkt/shared/phone';

import { readEnvironment } from '../environment.ts';

interface Person {
    email?: string | null;
    phone?: string | null;
}

interface PersonKeys {
    emailKey?: string;
    phoneKey?: string;
}

function hashOf(value: string, key: string): string {
    return createHmac('sha256', key).update(value).digest('hex');
}

export function personKeys(
    { email, phone }: Person,
    key: string = readEnvironment().PERSON_KEY,
): PersonKeys {
    const cleanedEmail = email?.trim().toLowerCase();
    const cleanedPhone = phone ? cleanPhone(phone) : null;
    return {
        ...(cleanedEmail && { emailKey: hashOf(cleanedEmail, key) }),
        ...(cleanedPhone && { phoneKey: hashOf(cleanedPhone, key) }),
    };
}

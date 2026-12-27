import { createHash, randomBytes } from 'node:crypto';

const SECRET_BYTES = 32;

export function hashSecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
}

export function makeSecret(): string {
    return randomBytes(SECRET_BYTES).toString('hex');
}

export const WITHDRAWN = { key_hash: '', on: false } as const;

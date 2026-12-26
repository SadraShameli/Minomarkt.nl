import {
    createCipheriv,
    createDecipheriv,
    createHmac,
    randomBytes,
} from 'node:crypto';

import { readEnvironment } from '../../../environment.ts';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const START_BYTES = 12;
const TAG_BYTES = 16;
const MARK_BYTES = 8;
const STORED = /^v1:([\w-]{11}):([\w-]{16}):([\w-]{22}):([\w-]*)$/;

const KeyUse = {
    Encryption: 'settings-encryption',
    Mark: 'settings-mark',
} as const;

type KeyUse = (typeof KeyUse)[keyof typeof KeyUse];

function deriveKey(mainKey: string, use: KeyUse): Buffer {
    return createHmac('sha256', mainKey).update(use).digest();
}

function markOf(mainKey: string): string {
    return deriveKey(mainKey, KeyUse.Mark)
        .subarray(0, MARK_BYTES)
        .toString('base64url');
}

export function encryptText(
    value: string,
    mainKey: string = readEnvironment().SETTINGS_KEY,
): string {
    const start = randomBytes(START_BYTES);
    const cipher = createCipheriv(
        ALGORITHM,
        deriveKey(mainKey, KeyUse.Encryption),
        start,
        { authTagLength: TAG_BYTES },
    );
    const content = Buffer.concat([
        cipher.update(value, 'utf8'),
        cipher.final(),
    ]);
    return [
        VERSION,
        markOf(mainKey),
        start.toString('base64url'),
        cipher.getAuthTag().toString('base64url'),
        content.toString('base64url'),
    ].join(':');
}

export function decryptText(
    stored: string,
    mainKey: string = readEnvironment().SETTINGS_KEY,
): string {
    const [, mark, start, tag, content] = STORED.exec(stored) ?? [];
    if (!mark || !start || !tag || content === undefined) {
        throw new Error('The encrypted value has a wrong form');
    }
    if (mark !== markOf(mainKey)) {
        throw new Error('The value was encrypted with another SETTINGS_KEY');
    }
    const decipher = createDecipheriv(
        ALGORITHM,
        deriveKey(mainKey, KeyUse.Encryption),
        Buffer.from(start, 'base64url'),
        { authTagLength: TAG_BYTES },
    );
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    try {
        return Buffer.concat([
            decipher.update(Buffer.from(content, 'base64url')),
            decipher.final(),
        ]).toString('utf8');
    } catch (cause) {
        throw new Error('The encrypted value was changed', { cause });
    }
}

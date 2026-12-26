import { createHash, randomBytes } from 'node:crypto';

import * as z from 'zod';

import {
    decryptText,
    encryptText,
} from '../../modules/system/settings/cipher.ts';
import { withRedis } from '../redis.ts';
import { isSameSecret } from '../same-secret.ts';

const PLACE = 'google-connection';
const COUNTS_FOR_SECONDS = 10 * 60;
const STATE_BYTES = 32;

export interface Connecting {
    readonly fingerprint: string;
    readonly sessionId: string;
    readonly staffId: string;
}

const Pending = z.object({
    fingerprint: z.string(),
    sessionHash: z.string(),
    staffId: z.string(),
    verifier: z.string(),
});

function hashOf(value: string): string {
    return createHash('sha256').update(value).digest('hex');
}

function placeOf(state: string): string {
    return `${PLACE}:${hashOf(state)}`;
}

export async function keepPending(
    { fingerprint, sessionId, staffId }: Connecting,
    verifier: string,
): Promise<string> {
    const state = randomBytes(STATE_BYTES).toString('base64url');
    const pending: z.infer<typeof Pending> = {
        fingerprint,
        sessionHash: hashOf(sessionId),
        staffId,
        verifier: encryptText(verifier),
    };
    await withRedis((redis) =>
        redis.set(
            placeOf(state),
            JSON.stringify(pending),
            'EX',
            COUNTS_FOR_SECONDS,
        ),
    );
    return state;
}

export async function dropPending(state: string): Promise<void> {
    await withRedis((redis) => redis.del(placeOf(state)));
}

export async function takePending(
    state: string,
    { fingerprint, sessionId, staffId }: Connecting,
): Promise<string | null> {
    const stored = await withRedis((redis) => redis.getdel(placeOf(state)));
    if (stored === null) {
        return null;
    }
    const pending = Pending.parse(JSON.parse(stored));
    return pending.staffId === staffId &&
        isSameSecret(hashOf(sessionId), pending.sessionHash) &&
        isSameSecret(fingerprint, pending.fingerprint)
        ? decryptText(pending.verifier)
        : null;
}

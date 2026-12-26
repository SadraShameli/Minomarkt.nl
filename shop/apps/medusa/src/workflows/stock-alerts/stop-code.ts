import { createHmac, timingSafeEqual } from 'node:crypto';

import type { LinkAddress } from '@minomarkt/emails/lib/addresses';

import { readEnvironment } from '../../environment.ts';

const PURPOSE = 'stock-alert-stop:';
const BETWEEN = '.';

function signatureOf(alertId: string, key: string): Buffer {
    return createHmac('sha256', key).update(`${PURPOSE}${alertId}`).digest();
}

export function stopAddressOf(
    alertId: string,
    key: string = readEnvironment().PERSON_KEY,
): LinkAddress {
    const signature = signatureOf(alertId, key).toString('base64url');
    const stop = `${alertId}${BETWEEN}${signature}`;
    return `/voorraadmelding/?${new URLSearchParams({ stop })}`;
}

export function readStopCode(
    code: string,
    key: string = readEnvironment().PERSON_KEY,
): string | null {
    const [alertId = '', signature = ''] = code.split(BETWEEN);
    const wanted = signatureOf(alertId, key);
    const given = Buffer.from(signature, 'base64url');
    return given.length === wanted.length && timingSafeEqual(given, wanted)
        ? alertId
        : null;
}

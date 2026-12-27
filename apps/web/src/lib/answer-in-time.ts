'use client';

import { unstable_isUnrecognizedActionError } from 'next/navigation';

import { documentLocale } from './i18n/document-locale';
import { faultsIn } from './i18n/faults-in';
import { inTime, TooSlow } from './in-time';

const LONGEST_WAIT_MS = 30_000;
export const LONGEST_WAIT_FOR_ORDER_MS = 50_000;

export async function answerInTime<Answer>(
    ask: () => Promise<Answer>,
    longestWaitMs = LONGEST_WAIT_MS,
): Promise<Answer | string> {
    try {
        return await inTime(ask(), longestWaitMs);
    } catch (error) {
        const { general, outdated, tooSlow } = faultsIn(documentLocale());
        if (unstable_isUnrecognizedActionError(error)) {
            return outdated;
        }
        return error instanceof TooSlow ? tooSlow : general;
    }
}

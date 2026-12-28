'use client';

import { unstable_isUnrecognizedActionError } from 'next/navigation';

import { pageFaults } from './i18n/page-faults';
import { inTime, TooSlow } from './in-time';

export const LONGEST_WAIT_MS = 30_000;
export const LONGEST_WAIT_FOR_ORDER_MS = 50_000;

export async function answerInTime<Answer>(
    ask: () => Promise<Answer>,
    longestWaitMs = LONGEST_WAIT_MS,
): Promise<Answer | string> {
    try {
        return await inTime(ask(), longestWaitMs);
    } catch (error) {
        const { general, outdated, tooSlow } = pageFaults();
        if (unstable_isUnrecognizedActionError(error)) {
            return outdated;
        }
        return error instanceof TooSlow ? tooSlow : general;
    }
}

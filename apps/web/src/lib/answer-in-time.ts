'use client';

import { unstable_isUnrecognizedActionError } from 'next/navigation';

import {
    GENERAL_FAULT,
    OUTDATED,
    TOO_SLOW,
} from '~/components/problem-text/general';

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
        if (unstable_isUnrecognizedActionError(error)) {
            return OUTDATED;
        }
        return error instanceof TooSlow ? TOO_SLOW : GENERAL_FAULT;
    }
}

import 'server-only';
import { captureError } from '@minomarkt/observability/logger';
import {
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
} from '@minomarkt/shared/mode';
import * as z from 'zod';

import { environment } from '~/environment';
import type { HumanAction } from '~/lib/human-action';

import { readVisitorAddress } from './visitor-address';

const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const LONGEST_WAIT_MS = 5000;
const NOT_THE_VISITOR = new Set([
    'bad-request',
    'internal-error',
    'invalid-input-secret',
    'missing-input-secret',
]);

export const HumanState = {
    NotAsked: 'not-asked',
    Passed: 'passed',
    Refused: 'refused',
    Unreachable: 'unreachable',
} as const;

export type HumanState = (typeof HumanState)[keyof typeof HumanState];

const Verified = z.object({
    action: z.string().optional(),
    'error-codes': z.array(z.string()).default([]),
    hostname: z.string().optional(),
    metadata: z
        .object({ result_with_testing_key: z.boolean().optional() })
        .optional(),
    success: z.boolean(),
});

function secretKey(): string | null {
    return mayLeave(OutsideService.HumanCheck)
        ? (environment.TURNSTILE_SECRET_KEY ?? null)
        : null;
}

export function humanCheckSiteKey(): string | null {
    return secretKey() === null
        ? null
        : (environment.TURNSTILE_SITE_KEY ?? null);
}

async function verify(secret: string, token: string) {
    const address = await readVisitorAddress();
    const answer = await fetch(VERIFY, {
        body: new URLSearchParams({
            response: token,
            secret,
            ...(address !== null && { remoteip: address }),
        }),
        method: 'POST',
        signal: AbortSignal.timeout(LONGEST_WAIT_MS),
    });
    const verified = Verified.parse(await answer.json());
    const faults = verified['error-codes'].filter((code) =>
        NOT_THE_VISITOR.has(code),
    );
    if (faults.length > 0) {
        throw new Error(`Turnstile could not check: ${faults.join(', ')}`);
    }
    return verified;
}

export async function checkHuman(
    token: string | null,
    action: HumanAction,
): Promise<HumanState> {
    const secret = secretKey();
    if (secret === null) {
        return HumanState.NotAsked;
    }
    if (!token) {
        return HumanState.Refused;
    }
    try {
        const verified = await verify(secret, token);
        const isTrial =
            verified.metadata?.result_with_testing_key === true &&
            readMode() !== ShopMode.Live;
        const isOurs =
            isTrial ||
            (verified.hostname ===
                new URL(environment.SITE_ADDRESS).hostname &&
                verified.action === action);
        return verified.success && isOurs
            ? HumanState.Passed
            : HumanState.Refused;
    } catch (error) {
        captureError(
            new Error('The human check could not be reached', {
                cause: error,
            }),
        );
        return HumanState.Unreachable;
    }
}

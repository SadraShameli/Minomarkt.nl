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
const LONGEST_TOKEN = 2048;
const NOT_THE_VISITOR = new Set([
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

const Token = z.string().min(1).max(LONGEST_TOKEN);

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

const REFUSAL: z.infer<typeof Verified> = {
    'error-codes': [],
    success: false,
};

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
    const said = Verified.safeParse(await answer.json().catch(() => null));
    if (!said.success) {
        if (answer.status >= 400 && answer.status < 500) {
            return REFUSAL;
        }
        throw new Error(`Turnstile answered ${answer.status}`);
    }
    const verified = said.data;
    const faults = verified['error-codes'].filter((code) =>
        NOT_THE_VISITOR.has(code),
    );
    if (faults.length > 0) {
        throw new Error(`Turnstile could not check: ${faults.join(', ')}`);
    }
    return verified;
}

export async function checkHuman(
    token: unknown,
    action: HumanAction,
): Promise<HumanState> {
    const secret = secretKey();
    if (secret === null) {
        return HumanState.NotAsked;
    }
    const given = Token.safeParse(token);
    if (!given.success) {
        return HumanState.Refused;
    }
    try {
        const verified = await verify(secret, given.data);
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

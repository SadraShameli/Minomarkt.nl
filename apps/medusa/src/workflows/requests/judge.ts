import { captureError } from '@minomarkt/observability/logger';
import { LimitName } from '@minomarkt/shared/limits';
import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import type { Locale } from '@minomarkt/shared/values/locale';
import { RequestBox } from '@minomarkt/shared/values/requests';
import {
    type Challenge,
    createChallenge,
    randomInt,
    verifySolution,
} from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { z } from 'zod';

import { keyOf } from '~/api/limits/count';
import { readEnvironment } from '~/environment';
import { withRedis } from '~/lib/redis';

const SECOND_IN_MS = 1000;
const FASTEST_MS = 3 * SECOND_IN_MS;
const DAY_IN_SECONDS = 24 * 60 * 60;

const ALGORITHM = 'PBKDF2/SHA-256';
const ROUNDS_PER_TRY = 1000;
const FEWEST_TRIES = 500;
const MOST_TRIES = 1000;

const LINK = /https?:\/\/|www\.|\[url|<a\s/i;

const SentProof = z.object({
    challenge: z.object({
        parameters: z.object({
            algorithm: z.literal(ALGORITHM),
            cost: z.number(),
            data: z.object({ madeAt: z.number() }),
            expiresAt: z.number(),
            keyLength: z.number(),
            keyPrefix: z.string(),
            nonce: z.string(),
            salt: z.string(),
        }),
        signature: z.string().min(1),
    }),
    solution: z.object({ counter: z.number(), derivedKey: z.string() }),
});

type SentProof = z.infer<typeof SentProof>;

export interface Verdict {
    readonly box: Exclude<RequestBox, typeof RequestBox.Trash>;
    readonly usedProof: string | null;
}

export interface JudgedRequest {
    readonly input: RequestInput;
    readonly language: Locale;
    readonly visitor: string | null;
}

const SPAM: Verdict = { box: RequestBox.Spam, usedProof: null };
const DOUBTFUL: Verdict = { box: RequestBox.Doubtful, usedProof: null };

function proofKeyOf(signature: string): string {
    return `request-proof:${signature}`;
}

function startKeyOf(visitor: string): string {
    return `request-start:${keyOf(LimitName.FormStart, visitor)}`;
}

export function makeChallenge(): Promise<Challenge> {
    const madeAt = Date.now();
    return createChallenge({
        algorithm: ALGORITHM,
        cost: ROUNDS_PER_TRY,
        counter: randomInt(MOST_TRIES, FEWEST_TRIES),
        data: { madeAt },
        deriveKey,
        expiresAt: Math.floor(madeAt / SECOND_IN_MS) + DAY_IN_SECONDS,
        hmacSignatureSecret: readEnvironment().ALTCHA_SECRET,
    });
}

export async function noteStart(visitor: string): Promise<void> {
    await withRedis((redis) =>
        redis.set(startKeyOf(visitor), Date.now(), 'NX', 'EX', DAY_IN_SECONDS),
    );
}

export async function giveBackProof(signature: string): Promise<void> {
    await withRedis((redis) => redis.del(proofKeyOf(signature)));
}

function readProof(proof: string | null): SentProof | null {
    if (proof === null) {
        return null;
    }
    try {
        const content: unknown = JSON.parse(
            Buffer.from(proof, 'base64').toString('utf8'),
        );
        return SentProof.safeParse(content).data ?? null;
    } catch {
        return null;
    }
}

async function readValidSignature(
    proof: string | null,
): Promise<string | null> {
    const sent = readProof(proof);
    if (sent === null) {
        return null;
    }
    const { challenge, solution } = sent;
    const { verified } = await verifySolution({
        challenge,
        deriveKey,
        hmacSignatureSecret: readEnvironment().ALTCHA_SECRET,
        solution,
    });
    const age = Date.now() - challenge.parameters.data.madeAt;
    return verified && age >= FASTEST_MS ? challenge.signature : null;
}

function hasLink({ answers }: RequestInput): boolean {
    return Object.values(answers).some((answer) => LINK.test(String(answer)));
}

async function takeProof(
    redis: Bun.RedisClient,
    signature: string,
): Promise<boolean> {
    const answer = await redis.set(
        proofKeyOf(signature),
        '1',
        'NX',
        'EX',
        DAY_IN_SECONDS,
    );
    return answer === 'OK';
}

async function hasStartedInTime(
    redis: Bun.RedisClient,
    visitor: string,
): Promise<boolean> {
    const startedAt = await redis.get(startKeyOf(visitor));
    return startedAt !== null && Date.now() - Number(startedAt) >= FASTEST_MS;
}

export async function judgeRequest({
    input,
    visitor,
}: Omit<JudgedRequest, 'language'>): Promise<Verdict> {
    if (input.trap.trim() !== '') {
        return SPAM;
    }
    const signature = await readValidSignature(input.proof);
    const possibleStarter = hasLink(input) ? null : visitor;
    if (signature === null && possibleStarter === null) {
        return DOUBTFUL;
    }
    try {
        return await withRedis(async (redis) => {
            if (signature !== null && (await takeProof(redis, signature))) {
                return { box: RequestBox.Active, usedProof: signature };
            }
            return possibleStarter !== null &&
                (await hasStartedInTime(redis, possibleStarter))
                ? { box: RequestBox.Active, usedProof: null }
                : DOUBTFUL;
        });
    } catch (error) {
        captureError(
            new Error('The spam check could not reach Redis', {
                cause: error,
            }),
        );
        return DOUBTFUL;
    }
}

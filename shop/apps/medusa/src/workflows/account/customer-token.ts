import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    generateJwtToken,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { Session } from '@minomarkt/shared/shapes/sign-in';
import { ActorKind } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';

const SECONDS_PER_DAY = 24 * 60 * 60;
const SHORT_SECONDS = 2 * SECONDS_PER_DAY;
const LONG_SECONDS = 14 * SECONDS_PER_DAY;

const TokenTimes = z.object({ exp: z.number(), iat: z.number() });

export interface NewSession {
    readonly customerId: string;
    readonly staySignedIn: boolean;
}

export function firstSecondAfter(now: Date, validAfter: Date | null): number {
    const second = Math.floor(now.getTime() / 1000);
    return validAfter === null
        ? second
        : Math.max(second, Math.floor(validAfter.getTime() / 1000) + 1);
}

export function isLongSession(auth: unknown): boolean {
    const times = TokenTimes.safeParse(auth);
    return times.success && times.data.exp - times.data.iat > SHORT_SECONDS;
}

export async function makeSession(
    scope: MedusaContainer,
    { customerId, staySignedIn }: NewSession,
): Promise<Session> {
    const { http } = scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
        .projectConfig;
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles({ customer_id: customerId }, { take: 1 });
    const iat = firstSecondAfter(
        new Date(),
        profile?.sessions_valid_after ?? null,
    );
    const seconds = staySignedIn ? LONG_SECONDS : SHORT_SECONDS;
    const token = generateJwtToken(
        {
            actor_id: customerId,
            actor_type: ActorKind.Customer,
            app_metadata: { customer_id: customerId },
            auth_identity_id: '',
            iat,
            jti: randomUUID(),
            mfa_challenge_completed_at: null,
            mfa_enabled: false,
            user_metadata: {},
        },
        {
            expiresIn: seconds,
            jwtOptions: http.jwtOptions,
            secret: http.jwtSecret,
        },
    );
    return {
        keepUntil: staySignedIn
            ? new Date((iat + seconds) * 1000).toISOString()
            : null,
        token,
    };
}

export const startSession = createStep(
    'start-customer-session',
    async (input: NewSession, { container }) =>
        new StepResponse(await makeSession(container, input)),
);

export const endSessions = createStep(
    'end-customer-sessions',
    async (customerId: string, { container }) => {
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, { sessions_valid_after: new Date() });
        return new StepResponse(undefined, {
            customerId,
            validAfter: before.sessions_valid_after?.toISOString() ?? null,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(undo.customerId, {
                    sessions_valid_after:
                        undo.validAfter === null
                            ? null
                            : new Date(undo.validAfter),
                });
        }
    },
);

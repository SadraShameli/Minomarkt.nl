import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import type { APIRequestContext, APIResponse } from '@playwright/test';
import { generateSync } from 'otplib';
import { z } from 'zod';

import { staff } from '../../../infra/start-data/data/customers.ts';
import { OUTPUT_FOLDER, readSetting } from './settings.ts';

export const StaffPerson = {
    Owner: 'eigenaar',
    Staff: 'medewerker',
} as const;

export type StaffPerson = (typeof StaffPerson)[keyof typeof StaffPerson];

const PASSWORD_SETTINGS = {
    eigenaar: 'LOCAL_OWNER_PASSWORD',
    medewerker: 'LOCAL_STAFF_PASSWORD',
} as const satisfies Readonly<Record<StaffPerson, string>>;

const CODE_TIME = 30_000;
const SPARE_TIME = 1_000;
const MOST_TRIES = 4;

const tokenAnswer = z.object({ token: z.string() });

const signInAnswer = z.object({
    mfa_challenge: z.object({ id: z.string() }).optional(),
    token: z.string(),
});

const factorAnswer = z.object({
    mfa_factor: z.object({ id: z.string() }),
    secret: z.string(),
});

export function emailOf(person: StaffPerson): string {
    const found = staff.find(({ key }) => key === person);
    if (found === undefined) {
        throw new Error(`The invented data has no ${person}.`);
    }
    return found.email;
}

export function passwordOf(person: StaffPerson): string {
    return readSetting(PASSWORD_SETTINGS[person]);
}

export function sessionFile(person: StaffPerson): string {
    return join(OUTPUT_FOLDER, `session-${person}.json`);
}

function secretFile(person: StaffPerson): string {
    return fileURLToPath(
        new URL(`../.env.second-step-${person}`, import.meta.url),
    );
}

async function answerOf<Answer>(
    response: APIResponse,
    schema: z.ZodType<Answer>,
): Promise<Answer> {
    if (!response.ok()) {
        throw new Error(
            `${new URL(response.url()).pathname} answers ${response.status()}.`,
        );
    }
    return schema.parse(await response.json());
}

function withToken(token: string): { authorization: string } {
    return { authorization: `Bearer ${token}` };
}

async function sendFreshCode(
    secret: string,
    send: (code: string) => Promise<APIResponse>,
): Promise<APIResponse> {
    let response = await send(generateSync({ secret }));
    for (let tries = 1; !response.ok() && tries < MOST_TRIES; tries += 1) {
        await wait(CODE_TIME - (Date.now() % CODE_TIME) + SPARE_TIME);
        response = await send(generateSync({ secret }));
    }
    return response;
}

async function readSecret(person: StaffPerson): Promise<string> {
    const file = secretFile(person);
    if (!existsSync(file)) {
        throw new Error(
            `The second step of ${emailOf(person)} was set up outside these tests. Use a local shop with fresh start data.`,
        );
    }
    return (await readFile(file, 'utf8')).trim();
}

async function setUpSecondStep(
    request: APIRequestContext,
    address: string,
    person: StaffPerson,
    token: string,
): Promise<void> {
    const headers = withToken(token);
    const { mfa_factor: factor, secret } = await answerOf(
        await request.post(`${address}/auth/mfa/factors`, {
            data: { label: emailOf(person), provider: 'totp' },
            headers,
        }),
        factorAnswer,
    );
    await writeFile(secretFile(person), secret, { mode: 0o600 });
    const response = await sendFreshCode(secret, (code) =>
        request.post(`${address}/auth/mfa/factors/${factor.id}/verify`, {
            data: { code },
            headers,
        }),
    );
    if (!response.ok()) {
        throw new Error(`The second step of ${person} was not accepted.`);
    }
}

export async function signInStaff(
    request: APIRequestContext,
    person: StaffPerson,
): Promise<void> {
    const address = readSetting('DASHBOARD_ADDRESS');
    const signIn = async (): Promise<z.infer<typeof signInAnswer>> =>
        answerOf(
            await request.post(`${address}/auth/user/emailpass`, {
                data: {
                    email: emailOf(person),
                    password: passwordOf(person),
                },
            }),
            signInAnswer,
        );
    let first = await signIn();
    if (first.mfa_challenge === undefined) {
        await setUpSecondStep(request, address, person, first.token);
        first = await signIn();
    }
    const { mfa_challenge: challenge, token } = first;
    if (challenge === undefined) {
        throw new Error(`Medusa asks ${person} for no second step.`);
    }
    const response = await sendFreshCode(await readSecret(person), (code) =>
        request.post(`${address}/auth/mfa/challenges/${challenge.id}/verify`, {
            data: { code, method: 'totp' },
            headers: withToken(token),
        }),
    );
    const complete = await answerOf(response, tokenAnswer);
    const session = await request.post(`${address}/auth/session`, {
        headers: withToken(complete.token),
    });
    if (!session.ok()) {
        throw new Error(`${person} got no session.`);
    }
}

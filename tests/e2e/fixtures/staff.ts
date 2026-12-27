import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { staff } from '@minomarkt/infra/start-data/data/customers';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { generateSync } from 'otplib';
import { z } from 'zod';

import { OUTPUT_FOLDER, readSetting } from './settings.ts';

export const StaffPerson = {
    Owner: 'eigenaar',
    Staff: 'medewerker',
} as const;

export type StaffPerson = (typeof StaffPerson)[keyof typeof StaffPerson];

export interface StaffAccount {
    readonly email: string;
    readonly name: string;
    readonly password: string;
}

const PASSWORD_SETTINGS = {
    eigenaar: 'LOCAL_OWNER_PASSWORD',
    medewerker: 'LOCAL_STAFF_PASSWORD',
} as const satisfies Readonly<Record<StaffPerson, string>>;

const CODE_TIME = 30_000;
const SPARE_TIME = 1000;
const MOST_TRIES = 4;

const tokenAnswer = z.object({ token: z.string() });

const linkAnswer = z.object({ address: z.string() });

const signInAnswer = z.object({
    mfa_challenge: z.object({ id: z.string() }).optional(),
    token: z.string(),
});

const factorAnswer = z.object({
    mfa_factor: z.object({ id: z.string() }),
    secret: z.string(),
});

function emailOf(person: StaffPerson): string {
    const found = staff.find(({ key }) => key === person);
    if (found === undefined) {
        throw new Error(`The invented data has no ${person}.`);
    }
    return found.email;
}

function passwordOf(person: StaffPerson): string {
    return readSetting(PASSWORD_SETTINGS[person]);
}

export function sessionFile(person: StaffPerson): string {
    return path.join(OUTPUT_FOLDER, `session-${person}.json`);
}

function secretFile({ name }: StaffAccount): string {
    return fileURLToPath(
        new URL(`../.env.second-step-${name}`, import.meta.url),
    );
}

export async function forgetSecondStep(person: StaffAccount): Promise<void> {
    await rm(secretFile(person), { force: true });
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

async function readSecret(person: StaffAccount): Promise<string> {
    const file = secretFile(person);
    if (!existsSync(file)) {
        throw new Error(
            `The second step of ${person.email} was set up outside these tests. Use a local shop with fresh start data.`,
        );
    }
    return (await readFile(file, 'utf8')).trim();
}

async function setUpSecondStep(
    request: APIRequestContext,
    address: string,
    person: StaffAccount,
    token: string,
): Promise<void> {
    const headers = withToken(token);
    const { mfa_factor: factor, secret } = await answerOf(
        await request.post(`${address}/auth/mfa/factors`, {
            data: { label: person.email, provider: 'totp' },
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
        throw new Error(`The second step of ${person.name} was not accepted.`);
    }
}

export async function signInAs(
    request: APIRequestContext,
    person: StaffAccount,
): Promise<void> {
    const address = readSetting('DASHBOARD_ADDRESS');
    const signIn = async (): Promise<z.infer<typeof signInAnswer>> =>
        answerOf(
            await request.post(`${address}/auth/user/emailpass`, {
                data: {
                    email: person.email,
                    password: person.password,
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
        throw new Error(`Medusa asks ${person.name} for no second step.`);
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
        throw new Error(`${person.name} got no session.`);
    }
}

export async function signInStaff(
    request: APIRequestContext,
    person: StaffPerson,
): Promise<void> {
    await signInAs(request, {
        email: emailOf(person),
        name: person,
        password: passwordOf(person),
    });
}

export async function signInAtSite(request: APIRequestContext): Promise<void> {
    const start = await request.get(
        new URL('/staff/start', readSetting('SITE_ADDRESS')).href,
        { maxRedirects: 0 },
    );
    const state = start.headers().location?.split('/').at(-1);
    const { address } = await answerOf(
        await request.post(
            `${readSetting('DASHBOARD_ADDRESS')}/admin/shop/content-link`,
            { data: { state } },
        ),
        linkAnswer,
    );
    await request.get(address, { maxRedirects: 0 });
}

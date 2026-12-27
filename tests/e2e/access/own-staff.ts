import { randomUUID } from 'node:crypto';

import type { Role } from '@minomarkt/shared/values/people';
import {
    type APIRequestContext,
    type APIResponse,
    expect,
    type Page,
} from '@playwright/test';
import { generateSync } from 'otplib';
import { z } from 'zod';

import { readSetting } from '../fixtures/settings.ts';

const CODE_TIME = 30_000;
const SPARE_TIME = 1000;

const Token = z.object({ token: z.string() });

const Factor = z.object({
    mfa_factor: z.object({ id: z.string() }),
    secret: z.string(),
});

const Question = z.object({
    code: z.literal('needs_confirmation'),
    values: z.object({ code: z.string(), lines: z.array(z.string()) }),
});

const LogRow = z.object({ action: z.string(), result: z.string() });

export interface OwnPerson {
    readonly email: string;
    readonly id: string;
    readonly name: string;
    readonly password: string;
    readonly userId: string;
}

export function dashboard(path: string): string {
    return new URL(path, readSetting('DASHBOARD_ADDRESS')).href;
}

export async function inDatabase<Answer>(
    work: (sql: Bun.SQL) => Promise<Answer>,
): Promise<Answer> {
    await using sql = new Bun.SQL(readSetting('MEDUSA_DATABASE_URL'), {
        max: 1,
    });
    return await work(sql);
}

async function jsonOf<Answer>(
    response: APIResponse,
    shape: z.ZodType<Answer>,
): Promise<Answer> {
    expect(response.ok(), `${response.url()} answers`).toBe(true);
    return shape.parse(await response.json());
}

export async function makePerson(
    request: APIRequestContext,
    role: Role,
    name?: string,
): Promise<OwnPerson> {
    const key = randomUUID();
    const person = {
        email: `${key}@example.test`,
        id: `staff_${key}`,
        name: name ?? `Verzonnen ${key.slice(0, 8)}`,
        password: `wachtwoord-${key}`,
        userId: `user_${key}`,
    };
    const { email, id, password, userId } = person;
    await inDatabase(
        (sql) =>
            sql`insert into "invite" ("id", "email", "token", "expires_at") values (${`invite_${key}`}, ${email}, ${key}, now() + interval '1 hour')`,
    );
    const registered = await request.post(
        dashboard('/auth/user/emailpass/register'),
        {
            data: { email, password },
            headers: {
                'x-forwarded-for': `2001:db8:${key.slice(0, 4)}:${key.slice(4, 8)}::1`,
            },
        },
    );
    await jsonOf(registered, Token);
    await inDatabase((sql) =>
        sql.begin(async (work) => {
            await work`delete from "invite" where "id" = ${`invite_${key}`}`;
            await work`insert into "user" ("id", "email") values (${userId}, ${email})`;
            await work`update "auth_identity" set "app_metadata" = jsonb_build_object('user_id', ${userId}::text) where "id" in (select "auth_identity_id" from "provider_identity" where "entity_id" = ${email})`;
            await work`insert into "staff_member" ("id", "user_id", "email", "role", "name") values (${id}, ${userId}, ${email}, ${role}, ${person.name})`;
        }),
    );
    return person;
}

export async function signInByCall(
    { request }: Pick<Page, 'request'>,
    { email, password }: OwnPerson,
): Promise<void> {
    const { token } = await jsonOf(
        await request.post(dashboard('/auth/user/emailpass'), {
            data: { email, password },
        }),
        Token,
    );
    const headers = { authorization: `Bearer ${token}` };
    const { mfa_factor: factor, secret } = await jsonOf(
        await request.post(dashboard('/auth/mfa/factors'), {
            data: { provider: 'totp' },
            headers,
        }),
        Factor,
    );
    const verified = await jsonOf(
        await request.post(dashboard(`/auth/mfa/factors/${factor.id}/verify`), {
            data: { code: generateSync({ secret }) },
            headers,
        }),
        Token,
    );
    const session = await request.post(dashboard('/auth/session'), {
        headers: { authorization: `Bearer ${verified.token}` },
    });
    expect(session.ok()).toBe(true);
}

export async function fillPassword(
    page: Page,
    { email, password }: Pick<OwnPerson, 'email' | 'password'>,
): Promise<void> {
    await page.goto(dashboard('/app/login'));
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('button[type="submit"]').click();
}

export async function nextCode(page: Page, secret: string): Promise<string> {
    await page.waitForTimeout(
        CODE_TIME - (Date.now() % CODE_TIME) + SPARE_TIME,
    );
    return generateSync({ secret });
}

export async function savedStateAt(
    page: Page,
    address: string,
): Promise<string> {
    const response = await page.request.get(dashboard(address));
    return z.object({ savedState: z.string() }).parse(await response.json())
        .savedState;
}

export async function askQuestion(
    page: Page,
    address: string,
    data: object = {},
    method: 'delete' | 'post' = 'post',
): Promise<z.infer<typeof Question>['values']> {
    const response = await page.request[method](dashboard(address), { data });
    expect(response.status()).toBe(409);
    return Question.parse(await response.json()).values;
}

export async function doConfirmed(
    page: Page,
    address: string,
    data: object = {},
    method: 'delete' | 'post' = 'post',
): Promise<void> {
    const { code } = await askQuestion(page, address, data, method);
    const response = await page.request[method](dashboard(address), {
        data: { confirmation: code },
    });
    expect(response.ok()).toBe(true);
}

export function readLog({ id }: OwnPerson) {
    return inDatabase(async (sql) =>
        z
            .array(LogRow)
            .parse([
                ...(await sql<unknown[]>`select "action", "result" from "action_log" where "person" = ${id} order by "time"`),
            ]),
    );
}

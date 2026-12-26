import { setTimeout as wait } from 'node:timers/promises';

import type {
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { startReports } from '@minomarkt/observing/sentry';
import { ErrorsSettings } from '@minomarkt/shared/settings/errors';
import { Role } from '@minomarkt/shared/values/people';
import {
    captureException,
    createTransport,
    type ErrorEvent,
    flush,
    init,
    withIsolationScope,
} from '@sentry/bun';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { guard } from '../../src/api/middlewares.ts';

const SITE_KEY = 'invented-site-key-with-enough-characters';
const CUSTOMER_PAGE = '/store/customers/me';
const STAFF_PAGE = '/admin/orders';
const OPEN_PAGE = '/store/shop/menu';

const callers = vi.hoisted(() => ({
    requireCustomer: vi.fn(),
    requireStaff: vi.fn(),
}));

vi.mock('@medusajs/framework/http', async (load) => ({
    ...(await load<object>()),
    authenticate:
        () => (_request: unknown, _response: unknown, next: () => void) =>
            next(),
}));
vi.mock('../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_KEY }),
}));
vi.mock('../../src/api/limits/apply.ts', () => ({
    applyLimits: () => Promise.resolve(true),
}));
vi.mock('../../src/modules/people/access/require-customer.ts', () => ({
    readCustomer: () => Promise.resolve(null),
    requireCustomer: callers.requireCustomer,
}));
vi.mock('../../src/modules/staff/access/require-staff.ts', async (load) => ({
    ...(await load<object>()),
    requireStaff: callers.requireStaff,
}));
vi.mock('../../src/modules/staff/access/log.ts', async (load) => ({
    ...(await load<object>()),
    logView: () => Promise.resolve(),
}));

let users: Map<string, ErrorEvent['user']>;

async function start(sendPersonalData: boolean): Promise<void> {
    await startReports({
        program: 'medusa',
        read: () =>
            Promise.resolve(
                ErrorsSettings.parse({
                    sendPersonalData,
                    serverDsn: 'https://invented@errors.example.test/1',
                }),
            ),
        redisAddress: 'redis://127.0.0.1:1',
        start: (options) =>
            init({
                ...options,
                beforeSend: async (event, hint) => {
                    const sent = await options.beforeSend?.(event, hint);
                    if (sent) {
                        users.set(
                            sent.exception?.values?.[0]?.value ?? '',
                            sent.user,
                        );
                    }
                    return null;
                },
                defaultIntegrations: false,
                transport: (choices) =>
                    createTransport(choices, () => Promise.resolve({})),
            }),
    });
}

async function failAt(path: string, fault: string): Promise<void> {
    const response = { json: vi.fn(), sendStatus: vi.fn(), status: vi.fn() };
    await new Promise<void>((resolve, reject) => {
        guard(
            {
                auth_context: {},
                get: (name: string) =>
                    name === 'x-site-key' ? SITE_KEY : undefined,
                headers: {},
                method: 'GET',
                path,
                scope: {},
            } as unknown as MedusaRequest,
            response as unknown as MedusaResponse,
            () => {
                void wait(5).then(() => {
                    captureException(new Error(fault));
                    resolve();
                });
            },
        ).catch(reject);
    });
}

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'live');
    users = new Map();
    callers.requireCustomer.mockResolvedValue({
        customerId: 'cus_invented',
        email: 'noor@example.test',
    });
    callers.requireStaff.mockResolvedValue({
        email: 'staff@example.test',
        id: 'staff_invented',
        name: 'Invented Person',
        role: Role.Staff,
        secondStepDone: true,
        telegramNumbers: ['1'],
        userId: 'user_invented',
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

it('names a customer and a staff member while it is on', async () => {
    await start(true);
    await failAt(CUSTOMER_PAGE, 'customer');
    await failAt(STAFF_PAGE, 'staff');
    await flush();
    expect(users.get('customer')).toEqual({
        email: 'noor@example.test',
        id: 'cus_invented',
    });
    expect(users.get('staff')).toEqual({
        email: 'staff@example.test',
        id: 'staff_invented',
    });
});

it('gives the next request, and one at the same time, no user', async () => {
    await start(true);
    await Promise.all([
        failAt(CUSTOMER_PAGE, 'customer'),
        failAt(OPEN_PAGE, 'together'),
    ]);
    await failAt(OPEN_PAGE, 'next');
    captureException(new Error('outside'));
    await flush();
    expect([...users.keys()].toSorted()).toEqual([
        'customer',
        'next',
        'outside',
        'together',
    ]);
    expect(users.get('customer')?.id).toBe('cus_invented');
    for (const fault of ['next', 'outside', 'together']) {
        expect(users.get(fault)).toBeUndefined();
    }
});

it('uses the scope that Sentry made for the request', async () => {
    await start(true);
    await withIsolationScope(async () => {
        await failAt(CUSTOMER_PAGE, 'customer');
        captureException(new Error('same request'));
    });
    captureException(new Error('outside'));
    await flush();
    expect(users.get('same request')?.id).toBe('cus_invented');
    expect(users.get('outside')).toBeUndefined();
});

it('names nobody while it is off', async () => {
    await start(false);
    await failAt(CUSTOMER_PAGE, 'customer');
    await failAt(STAFF_PAGE, 'staff');
    await flush();
    expect([...users.values()]).toEqual([undefined, undefined]);
});

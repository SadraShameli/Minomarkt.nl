import { afterEach, expect, it, vi } from 'vitest';

import { nameCustomer } from '~/server/name-customer';

const nameVisitor = vi.hoisted(() => vi.fn());

vi.mock('@minomarkt/observability/server-sentry', () => ({ nameVisitor }));

afterEach(() => {
    vi.unstubAllEnvs();
    nameVisitor.mockReset();
});

it('tells the reports only the id', async () => {
    vi.stubEnv(
        'NEXT_PUBLIC_SENTRY_DSN',
        'https://invented@errors.example.test/1',
    );
    await nameCustomer('cus_1');
    expect(nameVisitor).toHaveBeenCalledExactlyOnceWith('cus_1');
});

it('tells nobody without an address for reports', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    await nameCustomer('cus_1');
    expect(nameVisitor).not.toHaveBeenCalled();
});

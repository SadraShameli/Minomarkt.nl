import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, expect, it, vi } from 'vitest';

import { reportRequestError } from '~/features/error-reports/report-request-error';

const mocks = vi.hoisted(() => ({
    captureRequestError: vi.fn(),
    readCustomerOfSession: vi.fn(),
    sendsPersonalData: vi.fn(),
    setUser: vi.fn(),
    withIsolationScope: vi.fn((work: () => unknown) => work()),
}));

vi.mock('@minomarkt/observing/sentry', () => ({
    sendsPersonalData: mocks.sendsPersonalData,
}));
vi.mock('@sentry/nextjs', () => ({
    captureRequestError: mocks.captureRequestError,
    setUser: mocks.setUser,
    withIsolationScope: mocks.withIsolationScope,
}));
vi.mock('~/server/shop', () => ({
    readCustomerOfSession: mocks.readCustomerOfSession,
}));

const FAULT = new Error('invented');
const SIGNED_IN = '__Host-mino_customer=token';
const CUSTOMER = {
    addresses: [],
    email: 'noor@example.test',
    first_name: 'Noor',
    id: 'cus_invented',
    last_name: 'Verzonnen',
    phone: null,
};

async function fail(cookie?: string): Promise<void> {
    await reportRequestError(
        FAULT,
        { headers: { cookie }, method: 'GET', path: '/account/' },
        {
            routePath: '/account',
            routerKind: 'App Router',
            routeType: 'render',
        },
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.sendsPersonalData.mockReturnValue(true);
    mocks.readCustomerOfSession.mockResolvedValue({ customer: CUSTOMER });
});

it('names the customer by number and email address only', async () => {
    await fail(SIGNED_IN);
    expect(mocks.readCustomerOfSession).toHaveBeenCalledWith('token');
    expect(mocks.setUser).toHaveBeenCalledWith({
        email: 'noor@example.test',
        id: 'cus_invented',
    });
    expect(mocks.withIsolationScope).toHaveBeenCalledTimes(1);
    expect(mocks.captureRequestError).toHaveBeenCalledWith(
        FAULT,
        expect.anything(),
        expect.anything(),
    );
});

it('gives the next request no user', async () => {
    await fail(SIGNED_IN);
    await fail();
    expect(mocks.setUser).toHaveBeenLastCalledWith(null);
    expect(mocks.captureRequestError).toHaveBeenCalledTimes(2);
});

it('asks nothing and names nobody while the setting is off', async () => {
    mocks.sendsPersonalData.mockReturnValue(false);
    await fail(SIGNED_IN);
    expect(mocks.readCustomerOfSession).not.toHaveBeenCalled();
    expect(mocks.setUser).toHaveBeenCalledWith(null);
    expect(mocks.captureRequestError).toHaveBeenCalledTimes(1);
});

it('still reports when the shop does not know the customer', async () => {
    mocks.readCustomerOfSession.mockResolvedValue({
        code: ProblemCode.Busy,
        values: {},
    });
    await fail(SIGNED_IN);
    expect(mocks.setUser).toHaveBeenCalledWith(null);
    expect(mocks.captureRequestError).toHaveBeenCalledTimes(1);
});

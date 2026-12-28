import { ProblemCode } from '@minomarkt/shared/problems';
import { answerAsShop } from '@minomarkt/web/tests/server/answer-as-shop';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as addresses } from '~/app/api/account/addresses/route';
import { GET as details } from '~/app/api/account/details/route';
import { GET as visitor } from '~/app/api/account/visitor/route';

const doors = vi.hoisted(() => ({
    readAccount: vi.fn(),
    readAddresses: vi.fn(),
    readCustomer: vi.fn(),
    readOwnAllergens: vi.fn(),
    readSavedDishes: vi.fn(),
    readSession: vi.fn(),
}));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/server/shop', () => doors);
vi.mock('~/server/session', () => ({ readSession: doors.readSession }));

const ACCOUNT = { customerId: 'cus_1' };

function request(owner: string | null): Request {
    return new Request('https://shop.example.test/api/account/details', {
        headers: owner === null ? {} : { 'x-page-person': owner },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    doors.readSession.mockResolvedValue('token');
    doors.readAccount.mockImplementation(answerAsShop('cus_1', ACCOUNT));
});

describe('an answer for one person', () => {
    it('is never kept by a browser or a server in between', async () => {
        const answer = await details(request('cus_1'));
        expect(await answer.json()).toEqual(ACCOUNT);
        expect(answer.headers.get('cache-control')).toBe('private, no-store');
        expect(answer.headers.get('vary')).toBe('cookie');
    });

    it('is refused to somebody else', async () => {
        const answer = await details(request('cus_2'));
        expect(answer.status).toBe(409);
        expect(await answer.text()).toBe('');
    });

    it('is refused without a session, and asks Medusa nothing', async () => {
        doors.readSession.mockResolvedValue(null);
        const answer = await addresses(request('cus_1'));
        expect(answer.status).toBe(401);
        expect(doors.readAddresses).not.toHaveBeenCalled();
    });

    it('is refused to a question that names nobody', async () => {
        expect((await details(request(null))).status).toBe(400);
        expect(doors.readAccount).not.toHaveBeenCalled();
    });
});

describe('who it is', () => {
    it('is nobody without a session', async () => {
        doors.readSession.mockResolvedValue(null);
        expect(await (await visitor()).json()).toEqual({
            allergens: null,
            customerId: null,
            savedDishIds: null,
        });
    });

    it('is not guessed when the shop gives no answer', async () => {
        doors.readCustomer.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        doors.readOwnAllergens.mockResolvedValue({ allergens: [] });
        doors.readSavedDishes.mockResolvedValue({ dishIds: [] });
        expect((await visitor()).status).toBe(503);
    });
});

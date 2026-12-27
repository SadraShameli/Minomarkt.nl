import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    submitAddress,
    submitDefault,
    submitRemoval,
} from '~/features/account/addresses/actions';
import { entryOf } from '~/features/account/addresses/schema';

const shop = vi.hoisted(() => ({
    addAddress: vi.fn(),
    changeAddress: vi.fn(),
    findAddress: vi.fn(),
    readCustomer: vi.fn(),
    removeAddress: vi.fn(),
}));

vi.mock('~/server/shop', () => shop);
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

const CUSTOMER = {
    addresses: [],
    first_name: 'Noor',
    id: 'cus_1',
    last_name: 'Verzonnen',
};
const ENTRY = {
    ...entryOf(null),
    address_1: 'Voorbeeldstraat',
    address_2: '1',
    city: 'Voorbeeldstad',
    postal_code: '1234 AB',
};

beforeEach(() => {
    vi.clearAllMocks();
    shop.readCustomer.mockResolvedValue({ customer: CUSTOMER });
    shop.addAddress.mockResolvedValue({ customer: CUSTOMER });
    shop.changeAddress.mockResolvedValue({ customer: CUSTOMER });
    shop.removeAddress.mockResolvedValue({ deleted: true, id: 'cuaddr_1' });
});

describe('saving an address', () => {
    it('takes the names of the account when they are empty', async () => {
        expect(
            await submitAddress({ entry: ENTRY, id: null, owner: 'cus_1' }),
        ).toEqual({ result: 'done' });
        expect(shop.addAddress).toHaveBeenCalledWith(
            expect.objectContaining({
                country_code: 'nl',
                first_name: 'Noor',
                last_name: 'Verzonnen',
                postal_code: '1234AB',
            }),
        );
    });

    it('adds an address once when it is sent again', async () => {
        const saved = {
            ...ENTRY,
            country_code: 'nl',
            first_name: 'Noor',
            id: 'cuaddr_1',
            last_name: 'Verzonnen',
            phone: null,
            postal_code: '1234AB',
        };
        shop.readCustomer.mockResolvedValue({
            customer: { ...CUSTOMER, addresses: [saved] },
        });
        const send = (changes: Partial<typeof ENTRY>) =>
            submitAddress({
                entry: { ...ENTRY, ...changes },
                id: null,
                owner: 'cus_1',
            });

        expect(await send({})).toEqual({ result: 'done' });
        expect(shop.addAddress).not.toHaveBeenCalled();
        expect(shop.changeAddress).not.toHaveBeenCalled();

        await send({ is_default_shipping: true });
        expect(shop.changeAddress).toHaveBeenCalledExactlyOnceWith(
            'cuaddr_1',
            { is_default_shipping: true },
        );

        await send({ address_2: '2' });
        expect(shop.addAddress).toHaveBeenCalledOnce();
    });

    it('changes the address that was opened', async () => {
        await submitAddress({
            entry: { ...ENTRY, first_name: 'Sam' },
            id: 'cuaddr_1',
            owner: 'cus_1',
        });
        expect(shop.changeAddress).toHaveBeenCalledWith(
            'cuaddr_1',
            expect.objectContaining({ first_name: 'Sam' }),
        );
    });

    it('saves nothing with a mistake', async () => {
        const answer = await submitAddress({
            entry: { ...ENTRY, city: '' },
            id: null,
            owner: 'cus_1',
        });
        expect(answer).toEqual({
            result: 'faults',
            texts: { city: 'Plaats is een verplicht veld.' },
        });
        expect(shop.readCustomer).not.toHaveBeenCalled();
    });

    it('saves nothing for somebody else', async () => {
        const chosen = { id: 'cuaddr_1', owner: 'cus_2' };
        const other = { result: 'other-customer' };
        expect(
            await submitAddress({ entry: ENTRY, id: null, owner: 'cus_2' }),
        ).toEqual(other);
        expect(await submitRemoval(chosen)).toEqual(other);
        expect(await submitDefault(chosen)).toEqual(other);
        expect(shop.addAddress).not.toHaveBeenCalled();
        expect(shop.removeAddress).not.toHaveBeenCalled();
        expect(shop.changeAddress).not.toHaveBeenCalled();
    });

    it('tells a session that ended from a fault', async () => {
        const chosen = { id: 'cuaddr_1', owner: 'cus_1' };
        shop.removeAddress.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        expect(await submitRemoval(chosen)).toEqual({ result: 'refused' });
        shop.readCustomer.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        expect(await submitRemoval(chosen)).toEqual({ result: 'signed-out' });
    });

    it('makes one address the default', async () => {
        await submitDefault({ id: 'cuaddr_1', owner: 'cus_1' });
        expect(shop.changeAddress).toHaveBeenCalledWith('cuaddr_1', {
            is_default_shipping: true,
        });
    });
});

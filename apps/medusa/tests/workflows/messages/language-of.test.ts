import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import {
    languageOfPerson,
    languagesOfOrders,
    orderMessageLanguage,
} from '~/workflows/messages/language-of';

vi.mock('~/lib/person-key', () => ({
    personKeys: ({
        email,
        phone,
    }: {
        email?: string | null;
        phone?: string | null;
    }) => ({
        ...(email && { emailKey: `key of ${email}` }),
        ...(phone && { phoneKey: `key of ${phone}` }),
    }),
}));

const EMAIL = 'gast@example.test';
const PHONE = '0600000001';

const listCustomerProfiles = vi.fn();
const listOrderRecords = vi.fn();
const scope = {
    resolve: (name: string) =>
        ({
            [ORDERS_MODULE]: { listOrderRecords },
            [PEOPLE_MODULE]: { listCustomerProfiles },
        })[name],
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    listCustomerProfiles.mockResolvedValue([]);
    listOrderRecords.mockResolvedValue([]);
});

describe('the language of a person', () => {
    it('keeps the original words separate from new messages', async () => {
        listOrderRecords.mockResolvedValue([
            { contact_language: 'fa', language: 'nl', order_id: 'order_1' },
        ]);
        expect(await orderMessageLanguage(scope, 'order_1')).toBe('fa');
        expect(await languagesOfOrders(scope, ['order_1'])).toEqual(
            new Map([['order_1', 'nl']]),
        );
    });

    it('is that of the account', async () => {
        listCustomerProfiles.mockResolvedValue([{ language: 'tr' }]);
        listOrderRecords.mockResolvedValue([{ language: 'pl' }]);
        expect(
            await languageOfPerson(scope, {
                customerId: 'cus_1',
                email: EMAIL,
            }),
        ).toBe('tr');
    });

    it('is that of the newest order without an account', async () => {
        listOrderRecords.mockResolvedValue([{ language: 'pl' }]);
        expect(
            await languageOfPerson(scope, {
                customerId: 'cus_guest',
                email: EMAIL,
                phone: PHONE,
            }),
        ).toBe('pl');
        expect(listOrderRecords).toHaveBeenCalledExactlyOnceWith(
            { email_key: `key of ${EMAIL}` },
            {
                order: { placed_at: 'DESC' },
                select: ['id', 'language', 'contact_language'],
                take: 1,
            },
        );
    });

    it('follows the phone when the address never ordered', async () => {
        listOrderRecords.mockImplementation(
            async (person: { phone_key?: string }) =>
                person.phone_key === `key of ${PHONE}`
                    ? [{ language: 'uk' }]
                    : [],
        );
        expect(
            await languageOfPerson(scope, {
                customerId: null,
                email: EMAIL,
                phone: PHONE,
            }),
        ).toBe('uk');
    });

    it('is Dutch for somebody nobody knows', async () => {
        expect(
            await languageOfPerson(scope, { customerId: null, email: EMAIL }),
        ).toBe('nl');
        expect(await languageOfPerson(scope, { customerId: null })).toBe('nl');
        expect(listOrderRecords).toHaveBeenCalledOnce();
    });
});

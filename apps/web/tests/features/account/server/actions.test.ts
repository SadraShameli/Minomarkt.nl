import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { PrivacyKind } from '@minomarkt/shared/values/people';
import { answerAsShop } from '@minomarkt/web/tests/server/answer-as-shop';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type DetailsEntry,
    detailsOf,
} from '~/features/account/details/schema';
import {
    submitAllergens,
    submitClaim,
    submitDetails,
    submitGoogleEnd,
    submitPasswordChange,
    submitPrivacy,
} from '~/features/account/server/actions';

const { keepSession, passMessages, readSession, shop } = vi.hoisted(() => ({
    keepSession: vi.fn(),
    passMessages: vi.fn(),
    readSession: vi.fn(),
    shop: {
        addAddress: vi.fn(),
        askEmailChange: vi.fn(),
        askPrivacy: vi.fn(),
        changeAddress: vi.fn(),
        changePassword: vi.fn(),
        claimOrders: vi.fn(),
        disconnectGoogle: vi.fn(),
        findAddress: vi.fn(),
        readAccount: vi.fn(),
        readAddresses: vi.fn(),
        readCustomer: vi.fn(),
        saveAllergens: vi.fn(),
        saveDetails: vi.fn(),
    },
}));

vi.mock('~/components/messages/pass-messages', () => ({
    PassedFor: { NextPage: 5 },
    passMessages,
}));
vi.mock('~/features/account/server/start-session', () => ({ keepSession }));
vi.mock('~/server/session', () => ({ clearSession: vi.fn(), readSession }));
vi.mock('~/server/shop', () => shop);

const ACCOUNT = {
    customerId: 'cus_1',
    displayName: 'Noor',
    email: 'noor@example.test',
    firstName: 'Noor',
    hasPassword: true,
    lastName: 'Verzonnen',
} as Account;
const SESSION = { keepUntil: null, token: 'invented' };

function save(changes: Partial<DetailsEntry> = {}, owner = 'cus_1') {
    return submitDetails({
        entry: { ...detailsOf(ACCOUNT, null), ...changes },
        owner,
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    shop.readAccount.mockResolvedValue(ACCOUNT);
    readSession.mockResolvedValue('invented-token');
    shop.readCustomer.mockResolvedValue({ customer: { id: 'cus_1' } });
    shop.readAddresses.mockResolvedValue({ addresses: [] });
    for (const call of [
        shop.addAddress,
        shop.askEmailChange,
        shop.changeAddress,
        shop.disconnectGoogle,
        shop.saveDetails,
    ]) {
        call.mockResolvedValue({ received: true });
    }
    shop.changePassword.mockResolvedValue(SESSION);
});

describe('saving the details', () => {
    it('saves the names and makes no empty address', async () => {
        expect(await save({ firstName: 'Sam' })).toEqual({
            emailProblem: null,
            newEmail: null,
        });
        expect(shop.saveDetails).toHaveBeenCalledWith({
            displayName: 'Noor',
            firstName: 'Sam',
            lastName: 'Verzonnen',
        });
        expect(shop.askEmailChange).not.toHaveBeenCalled();
        expect(shop.addAddress).not.toHaveBeenCalled();
    });

    it('makes the default address when there is none', async () => {
        await save({ city: 'Voorbeeldstad' });
        expect(shop.addAddress).toHaveBeenCalledWith(
            expect.objectContaining({
                city: 'Voorbeeldstad',
                first_name: 'Noor',
                is_default_shipping: true,
            }),
        );
    });

    it('changes only the default address', async () => {
        shop.readAddresses.mockResolvedValue({
            addresses: [
                { id: 'cuaddr_1', is_default_shipping: false },
                { id: 'cuaddr_2', is_default_shipping: true },
            ],
        });
        await save({ city: 'Voorbeeldstad' });
        const anything: unknown = expect.anything();
        expect(shop.changeAddress).toHaveBeenCalledExactlyOnceWith(
            'cuaddr_2',
            expect.not.objectContaining({ first_name: anything }),
        );
        expect(shop.addAddress).not.toHaveBeenCalled();
    });

    it('asks to confirm another email address', async () => {
        const email = 'anders@example.test';
        expect(await save({ currentPassword: 'invented', email })).toEqual({
            emailProblem: null,
            newEmail: email,
        });
        expect(shop.askEmailChange).toHaveBeenCalledWith({
            currentPassword: 'invented',
            email,
        });
    });

    it('keeps the rest when the email address is refused', async () => {
        const emailProblem = { code: ProblemCode.WrongPassword, values: {} };
        shop.askEmailChange.mockResolvedValue(emailProblem);
        expect(
            await save({
                currentPassword: 'invented',
                email: 'anders@example.test',
            }),
        ).toEqual({ emailProblem, newEmail: 'anders@example.test' });
        expect(shop.saveDetails).toHaveBeenCalledOnce();
    });

    it.each([
        ['the names', shop.saveDetails],
        ['the address', shop.addAddress],
    ])('sends no mail when saving %s fails', async (_, call) => {
        call.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        expect(
            await save({
                city: 'Voorbeeldstad',
                currentPassword: 'invented',
                email: 'anders@example.test',
            }),
        ).toEqual({ code: ProblemCode.Busy, values: {} });
        expect(shop.askEmailChange).not.toHaveBeenCalled();
    });

    it('asks the password again when the page was old', async () => {
        expect(await save({ email: 'anders@example.test' })).toMatchObject({
            emailProblem: { code: ProblemCode.DetailsMissing },
        });
        expect(shop.saveDetails).not.toHaveBeenCalled();
    });

    it('stops for another customer and after signing out', async () => {
        expect(await save({}, 'cus_2')).toMatchObject({
            code: ProblemCode.ChangedMeanwhile,
        });
        const signedOut = { code: ProblemCode.NotAllowed, values: {} };
        shop.readAccount.mockResolvedValue(signedOut);
        expect(await save()).toEqual(signedOut);
        expect(shop.saveDetails).not.toHaveBeenCalled();
    });
});

describe('password and Google', () => {
    const PASSWORDS = { currentPassword: 'invented', password: 'nieuw-woord' };

    it('keeps this browser signed in after another password', async () => {
        expect(await submitPasswordChange(PASSWORDS, 'cus_1')).toEqual({
            received: true,
        });
        expect(keepSession).toHaveBeenCalledWith(SESSION);
    });

    it('changes nothing for another customer', async () => {
        const refused = { code: ProblemCode.ChangedMeanwhile };
        for (const call of [
            shop.askPrivacy,
            shop.changePassword,
            shop.disconnectGoogle,
        ]) {
            call.mockImplementation(answerAsShop('cus_1', SESSION));
        }
        expect(await submitPasswordChange(PASSWORDS, 'cus_2')).toMatchObject(
            refused,
        );
        expect(await submitGoogleEnd('cus_2')).toMatchObject(refused);
        expect(
            await submitPrivacy({ kind: PrivacyKind.Erase }, 'cus_2'),
        ).toMatchObject(refused);
        expect(passMessages).toHaveBeenCalledExactlyOnceWith(
            [
                {
                    kind: 'error',
                    text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
                },
            ],
            5,
        );
        expect(keepSession).not.toHaveBeenCalled();
    });
});

describe('allergens and earlier orders', () => {
    const WISH = { consent: false } as const;
    const CLAIM = { key: 'invented-key' };

    it('are those of the customer of the page', async () => {
        shop.saveAllergens.mockResolvedValue({ allergens: [] });
        shop.claimOrders.mockResolvedValue({ linkSent: true });
        await submitAllergens(WISH, 'cus_1');
        await submitClaim(CLAIM, 'cus_1');
        expect(shop.saveAllergens).toHaveBeenCalledExactlyOnceWith(WISH);
        expect(shop.claimOrders).toHaveBeenCalledExactlyOnceWith(CLAIM);
    });

    it('are not those of somebody else who is signed in', async () => {
        const code = ProblemCode.ChangedMeanwhile;
        shop.saveAllergens.mockImplementation(answerAsShop('cus_1', {}));
        shop.claimOrders.mockImplementation(answerAsShop('cus_1', {}));
        expect(await submitAllergens(WISH, 'cus_2')).toMatchObject({ code });
        expect(await submitClaim(CLAIM, 'cus_2')).toMatchObject({ code });
        expect(shop.readCustomer).not.toHaveBeenCalled();
    });
});

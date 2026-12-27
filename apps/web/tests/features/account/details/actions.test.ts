import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    submitDetails,
    submitGoogleEnd,
    submitPasswordChange,
} from '~/features/account/details/actions';
import {
    type DetailsEntry,
    detailsOf,
} from '~/features/account/details/schema';

const { keepSession, shop } = vi.hoisted(() => ({
    keepSession: vi.fn(),
    shop: {
        addAddress: vi.fn(),
        askEmailChange: vi.fn(),
        changeAddress: vi.fn(),
        changePassword: vi.fn(),
        disconnectGoogle: vi.fn(),
        findAddress: vi.fn(),
        readAccount: vi.fn(),
        readAddresses: vi.fn(),
        saveDetails: vi.fn(),
    },
}));

vi.mock('~/features/account/server/start-session', () => ({ keepSession }));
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
            newEmail: null,
            result: 'done',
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
            newEmail: email,
            result: 'done',
        });
        expect(shop.askEmailChange).toHaveBeenCalledWith({
            currentPassword: 'invented',
            email,
        });
    });

    it('keeps the rest and names a wrong password', async () => {
        shop.askEmailChange.mockResolvedValue({
            code: ProblemCode.WrongPassword,
            values: {},
        });
        expect(
            await save({
                currentPassword: 'invented',
                email: 'anders@example.test',
            }),
        ).toEqual({
            result: 'faults',
            texts: {
                currentPassword:
                    'Dit wachtwoord klopt niet. Probeer het opnieuw.',
            },
        });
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
        ).toMatchObject({ result: 'refused' });
        expect(shop.askEmailChange).not.toHaveBeenCalled();
    });

    it('says that the mail could not go out', async () => {
        shop.askEmailChange.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        expect(
            await save({
                currentPassword: 'invented',
                email: 'anders@example.test',
            }),
        ).toEqual({
            result: 'refused',
            text: 'We konden de bevestigingsmail niet versturen. Je e-mailadres is niet gewijzigd. Probeer het later opnieuw.',
        });
    });

    it('stops for another customer and after signing out', async () => {
        expect(await save({}, 'cus_2')).toEqual({ result: 'other-customer' });
        shop.readAccount.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        expect(await save()).toEqual({ result: 'signed-out' });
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
        expect(await submitPasswordChange(PASSWORDS, 'cus_2')).toMatchObject(
            refused,
        );
        expect(await submitGoogleEnd('cus_2')).toMatchObject(refused);
        expect(shop.changePassword).not.toHaveBeenCalled();
        expect(shop.disconnectGoogle).not.toHaveBeenCalled();
    });
});

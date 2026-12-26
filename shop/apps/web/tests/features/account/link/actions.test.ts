import { ProblemCode } from '@minomarkt/shared/problems';
import {
    AccountPlace,
    EmailUndoResult,
} from '@minomarkt/shared/shapes/sign-in';
import { LinkKind, PrivacyKind } from '@minomarkt/shared/values/people';
import { beforeEach, expect, it, vi } from 'vitest';

import { submitLink } from '~/features/account/link/actions';
import { undoneText } from '~/features/account/password/undone';

const mocks = vi.hoisted(() => ({
    clearLinkCode: vi.fn(),
    clearSession: vi.fn(),
    confirmEmailChange: vi.fn(),
    confirmPrivacy: vi.fn(),
    readLinkCode: vi.fn(),
    signInWithLink: vi.fn(),
    startSession: vi.fn(),
    undoEmailChange: vi.fn(),
    writeLinkCode: vi.fn(),
}));

vi.mock('~/features/account/link/link-cookie', () => mocks);
vi.mock('~/features/account/server/start-session', () => mocks);
vi.mock('~/server/session', () => mocks);
vi.mock('~/server/shop', () => mocks);

beforeEach(() => {
    vi.resetAllMocks();
    mocks.readLinkCode.mockResolvedValue('invented-code');
});

const SIGNED_IN = {
    addedOrders: 0,
    keepUntil: null,
    newAccount: false,
    passwordCode: null,
    returnTo: AccountPlace.Checkout,
    token: 'invented',
};

it.each([LinkKind.SignIn, LinkKind.ClaimOrders])(
    'signs in with %s and goes to the right place',
    async (kind) => {
        mocks.signInWithLink.mockResolvedValue(SIGNED_IN);
        expect(await submitLink(kind)).toEqual({ address: '/afrekenen/' });
        expect(mocks.startSession).toHaveBeenCalledExactlyOnceWith(SIGNED_IN);
        expect(mocks.clearLinkCode).toHaveBeenCalledOnce();
    },
);

it('asks a new password when an unproven one was removed', async () => {
    mocks.signInWithLink.mockResolvedValue({
        ...SIGNED_IN,
        addedOrders: 2,
        passwordCode: 'next-code',
    });
    expect(await submitLink(LinkKind.ClaimOrders)).toEqual({
        address: '/account/wachtwoord-vergeten/?hersteld=confirmed',
    });
    expect(undoneText('confirmed')).toBe(
        'Je e-mailadres is bevestigd. Kies een nieuw wachtwoord.',
    );
    expect(mocks.startSession).toHaveBeenCalledOnce();
    expect(mocks.writeLinkCode).toHaveBeenCalledExactlyOnceWith('next-code');
    expect(mocks.clearLinkCode).not.toHaveBeenCalled();
});

it('tells how many earlier orders were added', async () => {
    mocks.signInWithLink.mockResolvedValue({ ...SIGNED_IN, addedOrders: 2 });
    expect(await submitLink(LinkKind.ClaimOrders)).toEqual({
        done: '2 eerdere bestellingen zijn aan je account toegevoegd.',
    });
    expect(mocks.clearLinkCode).toHaveBeenCalledOnce();
});

const SIGNED_IN = {
    addedOrders: 0,
    keepUntil: null,
    newAccount: false,
    passwordCode: null,
    returnTo: AccountPlace.Dashboard,
    token: 'invented',
};

it('tells how many earlier orders were added', async () => {
    mocks.signInWithLink.mockResolvedValue({ ...SIGNED_IN, addedOrders: 2 });
    expect(await submitLink(LinkKind.ClaimOrders)).toEqual({
        done: '2 eerdere bestellingen zijn aan je account toegevoegd.',
    });
});

it('asks a new password when an unproven one was removed', async () => {
    mocks.signInWithLink.mockResolvedValue({
        ...SIGNED_IN,
        passwordCode: 'next-code',
    });
    expect(await submitLink(LinkKind.SignIn)).toEqual({
        address: '/account/wachtwoord-vergeten/?reden=bevestigd',
    });
    expect(mocks.startSession).toHaveBeenCalledOnce();
    expect(mocks.writeLinkCode).toHaveBeenCalledExactlyOnceWith('next-code');
});

it('confirms another address', async () => {
    mocks.confirmEmailChange.mockResolvedValue({ received: true });
    expect(await submitLink(LinkKind.EmailChange)).toEqual({
        done: 'Je e-mailadres is gewijzigd.',
    });
});

it('goes on to a new password after an undo', async () => {
    mocks.undoEmailChange.mockResolvedValue({
        passwordCode: 'next-code',
        result: EmailUndoResult.PutBack,
    });
    expect(await submitLink(LinkKind.EmailUndo)).toEqual({
        address: '/account/wachtwoord-vergeten/?reden=put_back',
    });
    expect(mocks.clearSession).toHaveBeenCalledOnce();
    expect(mocks.writeLinkCode).toHaveBeenCalledExactlyOnceWith('next-code');
});

it('asks to call when the address cannot be put back', async () => {
    mocks.undoEmailChange.mockResolvedValue({
        passwordCode: null,
        result: EmailUndoResult.ByHand,
    });
    expect(await submitLink(LinkKind.EmailUndo)).toEqual({
        done: 'Alle apparaten zijn uitgelogd, maar we konden je oude e-mailadres niet terugzetten. Neem contact met ons op.',
    });
    expect(mocks.clearSession).toHaveBeenCalledOnce();
});

it('says that erasing waits for an order', async () => {
    mocks.confirmPrivacy.mockResolvedValue({
        kind: PrivacyKind.Erase,
        waitsForOrders: true,
    });
    expect(await submitLink(LinkKind.Privacy)).toEqual({
        done: 'Je aanvraag is bevestigd. Er loopt nog een bestelling. We verwijderen je account zodra die klaar is.',
    });
});

it('keeps the code and the session when the shop refuses', async () => {
    const dead = { code: ProblemCode.LinkUsed, values: {} };
    mocks.signInWithLink.mockResolvedValue(dead);
    expect(await submitLink(LinkKind.SignIn)).toEqual(dead);
    expect(mocks.startSession).not.toHaveBeenCalled();
    expect(mocks.clearLinkCode).not.toHaveBeenCalled();
});

it('asks nothing without a code', async () => {
    mocks.readLinkCode.mockResolvedValue(null);
    expect(await submitLink(LinkKind.SignIn)).toEqual({
        code: ProblemCode.LinkUnknown,
        values: {},
    });
    expect(mocks.signInWithLink).not.toHaveBeenCalled();
});

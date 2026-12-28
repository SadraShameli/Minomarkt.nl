import { ProblemCode } from '@minomarkt/shared/problems';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { AddressForm } from '~/features/account/addresses/address-form';
import { loadPhoneCheck } from '~/lib/phone-check';

const mocks = vi.hoisted(() => ({
    keepDraft: vi.fn(),
    openHere: vi.fn(),
    searchAddress: vi.fn(),
    showMessage: vi.fn(),
    submitAddress: vi.fn(),
    takeDraft: vi.fn(),
}));

vi.mock('~/lib/i18n/open-here', () => ({ openHere: mocks.openHere }));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Success: 'success' },
    showMessage: mocks.showMessage,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => children,
}));
vi.mock('~/features/account/addresses/actions', () => ({
    searchAddress: mocks.searchAddress,
    submitAddress: mocks.submitAddress,
}));

vi.mock('~/features/account/form-draft', () => ({
    keepDraft: mocks.keepDraft,
    takeDraft: mocks.takeDraft,
    useDraftKeeper: () => ({ current: null }),
}));

const SEARCH_PAUSE = 350;
const DRAFT_OWNER = { address: '/account/adres/?nieuw=1', customerId: 'cus_1' };

const input = (label: RegExp) => screen.getByLabelText<HTMLInputElement>(label);

function type(label: RegExp, value: string): void {
    fireEvent.input(input(label), {
        inputType: 'insertText',
        target: { value },
    });
}

async function wait(milliseconds: number): Promise<void> {
    await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

const reload = vi.fn();

beforeAll(async () => {
    await loadPhoneCheck();
});

beforeEach(() => {
    vi.useFakeTimers();
    mocks.searchAddress.mockResolvedValue({
        city: 'Voorbeeldstad',
        street: 'Voorbeeldstraat',
    });
    mocks.submitAddress.mockResolvedValue({ received: true });
    mocks.takeDraft.mockReturnValue(null);
    vi.stubGlobal('location', { reload });
});

function show(hasSearch = true): void {
    render(
        <WithQuery>
            <AddressForm address={null} hasSearch={hasSearch} owner="cus_1" />
        </WithQuery>,
    );
}

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('AddressForm', () => {
    it('does not search, and says nothing, while the search is off', async () => {
        show(false);
        type(/^Postcode/, '1234AB');
        type(/^Nummer/, '1');
        await wait(SEARCH_PAUSE);
        expect(mocks.searchAddress).not.toHaveBeenCalled();
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('fills in street and place, which can be changed', async () => {
        show();
        type(/^Postcode/, '1234 ab');
        type(/^Nummer/, '12 A');
        await wait(SEARCH_PAUSE);

        expect(mocks.searchAddress).toHaveBeenCalledExactlyOnceWith({
            addition: 'A',
            number: '12',
            postcode: '1234AB',
        });
        expect(input(/^Straat/).value).toBe('Voorbeeldstraat');
        type(/^Straat/, 'Andere straat');
        expect(input(/^Straat/).value).toBe('Andere straat');
    });

    it('stays open to type when the search does not work', async () => {
        show();
        mocks.searchAddress.mockResolvedValue({
            code: ProblemCode.PostcodeUnavailable,
            values: {},
        });
        type(/^Postcode/, '1234AB');
        type(/^Nummer/, '1');
        await wait(SEARCH_PAUSE);
        expect(screen.getByRole('status').textContent).toBe(
            'Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.',
        );

        type(/^Straat/, 'Voorbeeldstraat');
        type(/^Plaats/, 'Voorbeeldstad');
        fireEvent.click(screen.getByRole('button', { name: 'Adres opslaan' }));
        await wait(0);

        expect(mocks.submitAddress).toHaveBeenCalledTimes(1);
        expect(mocks.showMessage).toHaveBeenCalledWith({
            kind: 'success',
            text: 'Adres opgeslagen.',
        });
        expect(mocks.openHere).toHaveBeenCalledExactlyOnceWith(
            '/account/adres/',
        );
    });

    it('moves a number that the browser filled in with the street', async () => {
        show();
        fireEvent.input(input(/^Straat/), {
            target: { value: 'Voorbeeldstraat 12' },
        });
        await wait(0);

        expect(input(/^Straat/).value).toBe('Voorbeeldstraat');
        expect(input(/^Nummer/).value).toBe('12');
    });

    it('explains mistakes and goes to the first', async () => {
        show();
        fireEvent.click(screen.getByRole('button', { name: 'Adres opslaan' }));
        await wait(0);

        expect(
            screen.getByText('Postcode is een verplicht veld.'),
        ).toBeTruthy();
        expect(mocks.submitAddress).not.toHaveBeenCalled();
    });

    it('keeps what was typed when the shop is silent', async () => {
        show();
        mocks.submitAddress.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        type(/^Postcode/, '1234AB');
        type(/^Nummer/, '1');
        type(/^Straat/, 'Voorbeeldstraat');
        type(/^Plaats/, 'Voorbeeldstad');
        fireEvent.click(screen.getByRole('button', { name: 'Adres opslaan' }));
        await wait(0);

        expect(mocks.showMessage).toHaveBeenCalledWith({
            kind: 'error',
            text: 'Er ging iets mis. Probeer het opnieuw.',
        });
        expect(input(/^Plaats/).value).toBe('Voorbeeldstad');
        expect(mocks.openHere).not.toHaveBeenCalled();
    });

    it('keeps what was typed for after signing in again', async () => {
        show();
        mocks.submitAddress.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        type(/^Postcode/, '1234AB');
        type(/^Nummer/, '1');
        type(/^Straat/, 'Voorbeeldstraat');
        type(/^Plaats/, 'Voorbeeldstad');
        fireEvent.click(screen.getByRole('button', { name: 'Adres opslaan' }));
        await wait(0);

        expect(mocks.takeDraft).toHaveBeenCalledWith(DRAFT_OWNER);
        expect(mocks.keepDraft).toHaveBeenCalledWith(
            DRAFT_OWNER,
            expect.objectContaining({ city: 'Voorbeeldstad' }),
        );
        expect(reload).toHaveBeenCalledTimes(1);
    });
});

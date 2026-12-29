import { ProblemCode } from '@minomarkt/shared/problems';
import { FormKind } from '@minomarkt/shared/values/requests';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { type PropsWithChildren, type Ref, useImperativeHandle } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RequestForm } from '~/features/requests/request-form';
import type { HumanCheckHandle } from '~/components/human-check/human-check';

const mocks = vi.hoisted(() => ({
    measureFormError: vi.fn(),
    measureGenerateLead: vi.fn(),
    replaceMessages: vi.fn(),
    showMessage: vi.fn(),
    start: vi.fn(),
    submitRequest: vi.fn(),
    submitWithoutScripts: vi.fn(),
    takeToken: vi.fn(),
}));

vi.mock('~/components/messages', () => ({
    MessageSource: { Form: 'form' },
    MessageType: { Error: 'error' },
    replaceMessages: mocks.replaceMessages,
    showMessage: mocks.showMessage,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => children,
}));
vi.mock('~/components/drawings/moving-drawing', () => ({
    MovingDrawing: () => null,
}));
vi.mock('~/features/measuring', () => ({
    measureFormError: mocks.measureFormError,
    measureGenerateLead: mocks.measureGenerateLead,
}));
vi.mock('~/features/requests/send-request', () => ({
    submitRequest: mocks.submitRequest,
    submitWithoutScripts: mocks.submitWithoutScripts,
}));
vi.mock('~/components/human-check/human-check', () => ({
    HumanCheck: ({ ref }: { ref: Ref<HumanCheckHandle> }) => {
        useImperativeHandle(ref, () => ({
            start: mocks.start,
            takeToken: mocks.takeToken,
        }));
        return null;
    },
}));

const MEASURED = { form: FormKind.Contact, title: 'Stel je vraag' };

function showForm(): void {
    render(
        <RequestForm
            form={FormKind.Contact}
            privacyUrl="/privacybeleid/"
            title={MEASURED.title}
        />,
    );
}

function fill(label: RegExp, value: string): void {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillAll(): void {
    fill(/Naam/, 'Verzonnen Gast');
    fill(/E-mailadres/, 'gast@example.test');
    fill(/Bericht/, 'Zijn jullie maandag open?');
}

function send(): void {
    fireEvent.click(screen.getByRole('button', { name: /Versturen/ }));
}

beforeEach(() => {
    mocks.takeToken.mockResolvedValue('proof');
    mocks.submitRequest.mockResolvedValue({ received: true });
});

afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
});

describe('RequestForm', () => {
    it('says what is wrong, goes to the first and keeps the rest', async () => {
        showForm();
        fill(/Bericht/, 'Hallo');
        fill(/E-mailadres/, 'gast');
        send();
        await screen.findByText('Naam is een verplicht veld.');
        expect(
            screen.getByText('Vul een geldig e-mailadres in.'),
        ).toBeDefined();
        expect(document.activeElement).toBe(screen.getByLabelText(/Naam/));
        expect(screen.getByDisplayValue('Hallo')).toBeDefined();
        expect(mocks.submitRequest).not.toHaveBeenCalled();
    });

    it('starts the check at the first focus and thanks after sending', async () => {
        showForm();
        fireEvent.focus(screen.getByLabelText(/Naam/));
        expect(mocks.start).toHaveBeenCalled();
        fillAll();
        send();
        await screen.findByText('We nemen zo snel mogelijk contact met je op.');
        expect(document.activeElement).toBe(screen.getByRole('status'));
        expect(mocks.submitRequest).toHaveBeenCalledWith(
            expect.objectContaining({ proof: 'proof', trap: '' }),
        );
        expect(mocks.measureGenerateLead).toHaveBeenCalledExactlyOnceWith(
            MEASURED,
        );
    });

    it('sends once after a double click', async () => {
        showForm();
        fillAll();
        send();
        send();
        await screen.findByText('Bedankt!');
        expect(mocks.submitRequest).toHaveBeenCalledOnce();
    });

    it('goes without a token that never came', async () => {
        mocks.takeToken.mockResolvedValue(null);
        showForm();
        fillAll();
        send();
        await screen.findByText('Bedankt!');
        expect(mocks.submitRequest).toHaveBeenCalledWith(
            expect.objectContaining({ proof: null }),
        );
    });

    it('keeps what was typed when the shop is silent', async () => {
        mocks.submitRequest.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        showForm();
        fillAll();
        send();
        await vi.waitFor(() => {
            expect(mocks.showMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    text: 'Versturen is niet gelukt. Probeer het opnieuw of bel ons.',
                }),
            );
        });
        expect(screen.getByDisplayValue('Verzonnen Gast')).toBeDefined();
        expect(mocks.measureFormError).toHaveBeenCalledExactlyOnceWith(
            MEASURED,
        );
    });

    it('stops waiting after 30 seconds', async () => {
        vi.useFakeTimers();
        mocks.submitRequest.mockReturnValue(new Promise(() => undefined));
        showForm();
        fillAll();
        send();
        await act(() => vi.advanceTimersByTimeAsync(30_000));
        expect(mocks.showMessage).toHaveBeenCalledWith(
            expect.objectContaining({
                text: 'Dit duurt te lang. Controleer je internet en probeer het opnieuw.',
            }),
        );
    });

    it('thanks but does not count a filled hidden field', async () => {
        showForm();
        fillAll();
        fill(/Laat dit veld leeg/, 'spam');
        send();
        await screen.findByText('Bedankt!');
        expect(mocks.measureGenerateLead).not.toHaveBeenCalled();
    });
});

describe('leaving a request', () => {
    const closesAtOnce = (): boolean =>
        window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

    it('is asked while something is typed, and no more after sending', async () => {
        showForm();
        expect(closesAtOnce()).toBe(true);
        fillAll();
        await act(() => vi.dynamicImportSettled());
        expect(closesAtOnce()).toBe(false);
        send();
        await screen.findByText('Bedankt!');
        expect(closesAtOnce()).toBe(true);
    });
});

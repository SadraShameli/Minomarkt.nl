import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ReviewForm } from '~/features/reviews/review-form';
import { ReviewPlace } from '~/features/reviews/review-place';
import { createQueryClient } from '~/lib/query/query-client';

const { measureReviewSubmit, reload, showMessage, submitReview, visitor } =
    vi.hoisted(() => ({
        measureReviewSubmit: vi.fn(),
        reload: vi.fn(),
        showMessage: vi.fn(),
        submitReview: vi.fn(),
        visitor: { customerId: null as null | string },
    }));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('motion/react', () => ({ useInView: () => true }));
vi.mock('~/components/drawings/review-done', () => ({
    ReviewDone: () => null,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => children,
}));
vi.mock('~/components/messages/messages', () => ({
    showMessage,
    showMissingPart: vi.fn(),
}));
vi.mock('~/components/messages', () => ({ showMissingPart: vi.fn() }));
vi.mock('~/features/measuring', () => ({ measureReviewSubmit }));
vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => ({ ...visitor, reload }),
}));
vi.mock('~/features/reviews/review-action', () => ({ submitReview }));

let client = createQueryClient();

const TEXT = 'Lekker en warm.';

function form() {
    return (
        <WithQuery client={client}>
            <ReviewForm
                dishId="dish"
                orderKey={undefined}
                privacyUrl="/privacybeleid/"
            />
        </WithQuery>
    );
}

const showForm = () => render(form());

function fill(label: RegExp, value: string): void {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillAll(): void {
    fireEvent.click(screen.getByRole('radio', { name: '4 sterren' }));
    fill(/Wat vond je ervan/, TEXT);
    fill(/Naam/, 'Verzonnen Gast');
    fill(/E-mailadres/, 'gast@example.test');
}

function send(): void {
    fireEvent.click(
        screen.getByRole('button', { name: 'Beoordeling versturen' }),
    );
}

beforeEach(() => {
    client = createQueryClient();
    visitor.customerId = null;
    submitReview.mockResolvedValue({ isStaff: false, received: true });
});

afterEach(() => {
    vi.resetAllMocks();
    window.history.replaceState(null, '', '/');
});

describe('ReviewForm', () => {
    it('says what is missing and keeps what was typed', async () => {
        showForm();
        fill(/Wat vond je ervan/, TEXT);
        send();

        await screen.findByText('Kies een aantal sterren.');
        expect(screen.getByText('Vul je naam in.')).toBeDefined();
        expect(screen.getByDisplayValue(TEXT)).toBeDefined();
        expect(submitReview).not.toHaveBeenCalled();
    });

    it('takes the key out of the address and sends it', async () => {
        window.history.replaceState(
            null,
            '',
            '/gerecht/kapsalon/?utm_medium=email&code=invented-key#reviews',
        );
        render(
            <WithQuery>
                <ReviewPlace dishId="dish" privacyUrl="/privacybeleid/" />
            </WithQuery>,
        );
        await screen.findByRole('radio', { name: '4 sterren' });
        await waitFor(() => {
            expect(window.location.search).toBe('?utm_medium=email');
        });
        expect(window.location.hash).toBe('#reviews');
        fillAll();
        send();

        await screen.findByText(/Bedankt voor je beoordeling!/);
        expect(submitReview).toHaveBeenCalledWith(
            {
                dishId: 'dish',
                email: 'gast@example.test',
                name: 'Verzonnen Gast',
                orderKey: 'invented-key',
                stars: 4,
                text: TEXT,
                trap: '',
            },
            null,
            'token',
        );
        expect(measureReviewSubmit).toHaveBeenCalledTimes(1);
    });

    it('thanks but does not count a filled hidden field', async () => {
        showForm();
        fillAll();
        fill(/Laat dit veld leeg/, 'spam');
        send();

        await screen.findByText(/Bedankt voor je beoordeling!/);
        expect(measureReviewSubmit).not.toHaveBeenCalled();
    });

    it('asks a customer for no name until the shop does', async () => {
        visitor.customerId = 'cus_1';
        submitReview.mockResolvedValue({
            code: ProblemCode.DetailsMissing,
            values: {
                fields: [{ fault: DetailFault.Required, field: 'name' }],
            },
        });
        showForm();
        await waitFor(() => {
            expect(screen.queryByLabelText(/Naam/)).toBeNull();
        });
        fireEvent.click(screen.getByRole('radio', { name: '4 sterren' }));
        fill(/Wat vond je ervan/, TEXT);
        send();

        await screen.findByText('Vul je naam in.');
        expect(screen.getByDisplayValue(TEXT)).toBeDefined();
    });

    it('sends as a customer only after a guest has read it', async () => {
        submitReview.mockResolvedValueOnce({
            code: ProblemCode.ChangedMeanwhile,
            values: {},
        });
        const { rerender } = showForm();
        fillAll();
        reload.mockImplementation(() => {
            visitor.customerId = 'cus_1';
            rerender(form());
            return Promise.resolve();
        });
        send();

        await waitFor(() => {
            expect(screen.queryByLabelText(/Naam/)).toBeNull();
        });
        expect(showMessage).toHaveBeenCalledWith({
            kind: 'error',
            source: 'form',
            text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
        });
        send();
        await screen.findByText(/Bedankt voor je beoordeling!/);
        expect(submitReview.mock.lastCall?.[1]).toBe('cus_1');
    });

    it.each([
        [
            'too many reviews',
            () =>
                Promise.resolve({
                    code: ProblemCode.TooManyAttempts,
                    values: { limit: 'product_review', waitSeconds: 60 },
                }),
            /morgen opnieuw/,
        ],
        [
            'a lost connection',
            () => Promise.reject(new Error('offline')),
            /Er ging iets mis/,
        ],
    ])('keeps the form at %s', async (_, answer, text) => {
        submitReview.mockImplementation(answer);
        showForm();
        fillAll();
        send();

        const shown: unknown = expect.stringMatching(text);
        await waitFor(() => {
            expect(showMessage).toHaveBeenCalledWith({
                kind: 'error',
                source: 'form',
                text: shown,
            });
        });
        expect(screen.getByDisplayValue(TEXT)).toBeDefined();
    });
});

it('asks before a typed review is left, not for a number of stars', async () => {
    const closesAtOnce = (): boolean =>
        window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    showForm();
    fireEvent.click(screen.getByRole('radio', { name: '4 sterren' }));
    await act(() => vi.dynamicImportSettled());
    expect(closesAtOnce()).toBe(true);
    fill(/Wat vond je ervan/, TEXT);
    await act(() => vi.dynamicImportSettled());
    expect(closesAtOnce()).toBe(false);
});

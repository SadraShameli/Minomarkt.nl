import { ProblemCode } from '@minomarkt/shared/problems';
import { SignupState } from '@minomarkt/shared/values/requests';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ConfirmedPage, {
    generateMetadata,
} from '~/app/[locale]/(site)/nieuwsbrief/bevestigd/page';
import {
    NewsletterResult,
    resultOf,
} from '~/features/requests/newsletter-result';

const { confirmNewsletter } = vi.hoisted(() => ({
    confirmNewsletter: vi.fn(),
}));

vi.mock('~/server/shop', () => ({ confirmNewsletter }));
vi.mock('~/components/page/notice-page', () => ({
    NoticePage: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('~/components/page/notice-sign', () => ({
    NoticeActions: ({ children }: { children: ReactNode }) => children,
    NoticeSign: ({
        face,
    }: {
        face: { action: ReactNode; text: string; title: string };
    }) => (
        <>
            <h1>{face.title}</h1>
            <p>{face.text}</p>
            {face.action}
        </>
    ),
}));

function pageWith(parameters: Record<string, string>) {
    return {
        params: Promise.resolve({ locale: 'nl' }),
        searchParams: Promise.resolve(parameters),
    };
}

beforeEach(() => {
    confirmNewsletter.mockReset();
});

describe('the result of the link', () => {
    it.each([
        [{ state: SignupState.Accepted }, 'done'],
        [{ state: SignupState.Cancelled }, 'failed'],
        [{ state: SignupState.Pending }, 'waiting'],
        [{ code: ProblemCode.LinkUnknown, values: {} } as const, 'failed'],
        [{ code: ProblemCode.Busy, values: {} } as const, 'waiting'],
    ])('after %j is %s', (answer, result) => {
        expect(resultOf(answer)).toBe(result);
    });

    it.each([
        ['done', 'Je bent aangemeld'],
        ['failed', 'Aanmelden niet gelukt'],
        ['waiting', 'Even geduld'],
    ] as const)(
        'shows %s, with the form only after a failure',
        (kind, title) => {
            render(<NewsletterResult result={kind} />);
            expect(screen.getByRole('heading', { name: title })).toBeDefined();
            const again = screen.queryByRole('link', {
                name: /Opnieuw.aanmelden/,
            });
            expect(again?.getAttribute('href') ?? null).toBe(
                kind === 'failed' ? '#footer-newsletter' : null,
            );
        },
    );
});

describe('the page after the link', () => {
    it('uses the code of the mail, and is not indexed', async () => {
        confirmNewsletter.mockResolvedValue({ state: SignupState.Accepted });
        const parameters = { code: 'invented-code' };
        render(await ConfirmedPage(pageWith(parameters)));
        expect(screen.getByRole('heading').textContent).toBe(
            'Je bent aangemeld',
        );
        expect(confirmNewsletter).toHaveBeenCalledWith({
            code: 'invented-code',
        });
        expect(await generateMetadata(pageWith(parameters))).toEqual({
            referrer: 'strict-origin',
            robots: { follow: false, index: false },
            title: 'Je bent aangemeld',
        });
    });

    it('asks nothing without a code', async () => {
        render(await ConfirmedPage(pageWith({})));
        expect(screen.getByRole('heading').textContent).toBe(
            'Aanmelden niet gelukt',
        );
        expect(confirmNewsletter).not.toHaveBeenCalled();
    });
});

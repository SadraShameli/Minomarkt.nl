import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ReviewState } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readReviewFigures } from '../../../../src/workflows/reports/read/reviews.ts';
import { figuresOf, rowsOf } from './blocks.ts';
import { pretendShop, type Tables } from './pretend-shop.ts';

const { judgeReviewRequests, ReviewSkip, readSettings } = vi.hoisted(() => ({
    judgeReviewRequests: vi.fn(),
    ReviewSkip: {
        NotPickedUp: 'not_picked_up',
        NoAddress: 'no_address',
        HandedOverTogether: 'handed_over_together',
        NoConsent: 'no_consent',
        Stopped: 'stopped',
        AskedRecently: 'asked_recently',
        NothingToAsk: 'nothing_to_ask',
    },
    readSettings: vi.fn(),
}));

vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readSettings,
}));
vi.mock(
    '../../../../src/workflows/review-requests/send-review-requests.ts',
    () => ({ judgeReviewRequests, ReviewSkip }),
);

const NOW = new Date('2027-01-09T13:30:00.000Z');
const PERIOD = { from: '2027-01-08', to: '2027-01-09' };

function report(tables: Tables = {}) {
    return readReviewFigures(pretendShop(tables), PERIOD, NOW);
}

function review(
    received: string,
    stars: number | null,
    state: ReviewState = ReviewState.Approved,
) {
    return { received_at: new Date(received), stars, state };
}

beforeEach(() => {
    judgeReviewRequests.mockReset().mockResolvedValue([]);
    readSettings.mockReset().mockResolvedValue(MessagesSettings.parse({}));
});

describe('the requests for a review', () => {
    it('are counted for today and for 7 Dutch days', async () => {
        const requests = [
            '2027-01-02T22:59:59.000Z',
            '2027-01-02T23:00:00.000Z',
            '2027-01-08T22:59:59.000Z',
            '2027-01-08T23:00:00.000Z',
        ].map((sent) => ({ sent_at: new Date(sent) }));
        const reviews = await report({
            ReviewRequests: [...requests, { sent_at: null }],
        });
        expect(figuresOf(reviews, 'Verzoeken om een beoordeling')).toEqual({
            'Mail staat': 'Aan',
            'Vandaag verstuurd': 1,
            'Laatste 7 dagen verstuurd': 3,
            'Kan nu een verzoek krijgen': 0,
        });
    });

    it('say when the mail is off', async () => {
        readSettings.mockResolvedValue(
            MessagesSettings.parse({
                kinds: { [MessageKind.ReviewRequest]: false },
            }),
        );
        expect(
            figuresOf(await report(), 'Verzoeken om een beoordeling'),
        ).toMatchObject({ 'Mail staat': 'Uit' });
    });

    it('have a Dutch name for every reason to skip an order', async () => {
        judgeReviewRequests.mockResolvedValue([
            { skip: null },
            { skip: ReviewSkip.Stopped },
            ...Object.values(ReviewSkip).map((skip) => ({ skip })),
        ]);
        const reviews = await report();
        expect(rowsOf(reviews, 'Overgeslagen bestellingen')).toEqual([
            ['Niet opgehaald', 1],
            ['Geen bruikbaar e-mailadres', 1],
            ['Samen met andere afgesloten', 1],
            ['Geen melding gezien of bezwaar gemaakt', 1],
            ['Afgemeld', 2],
            ['Onlangs al gevraagd', 1],
            ['Niets om te beoordelen', 1],
        ]);
        expect(
            figuresOf(reviews, 'Verzoeken om een beoordeling'),
        ).toMatchObject({ 'Kan nu een verzoek krijgen': 1 });
    });

    it('are judged by the rule that sends them', async () => {
        await report();
        expect(judgeReviewRequests).toHaveBeenCalledWith(
            expect.anything(),
            NOW,
        );
    });
});

describe('the reviews', () => {
    it('have an average without those that have no stars', async () => {
        const reviews = await report({
            Reviews: [
                review('2027-01-09T10:00:00.000Z', 5),
                review('2027-01-08T10:00:00.000Z', 4),
                review('2027-01-08T11:00:00.000Z', 4, ReviewState.Waiting),
                review('2027-01-08T12:00:00.000Z', null),
                review('2027-01-08T13:00:00.000Z', 1, ReviewState.Refused),
                review('2027-01-07T10:00:00.000Z', 1, ReviewState.Waiting),
            ],
        });
        expect(figuresOf(reviews, 'Beoordelingen')).toEqual({
            'Wacht op controle': 2,
            'Nieuw in deze periode': 4,
            'Gemiddeld aantal sterren': 4.3,
        });
    });

    it('have no average without stars', async () => {
        expect(figuresOf(await report(), 'Beoordelingen')).toMatchObject({
            'Gemiddeld aantal sterren': null,
        });
    });
});

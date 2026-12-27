import type { MedusaContainer } from '@medusajs/framework/types';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ReviewState } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';
import { readSettings } from '~/modules/system/settings/read';
import {
    judgeReviewRequests,
    ReviewSkip,
} from '~/workflows/review-requests/send-review-requests';
import { momentsOf, type Period } from './period.ts';
import {
    buildReport,
    count,
    DateName,
    figure,
    figuresBlock,
    tableBlock,
    text,
} from './view.ts';

const DAYS_OF_REQUESTS = 7;
const STARS_DECIMALS = 10;

export const SKIP_NAMES = {
    [ReviewSkip.NotPickedUp]: 'Niet opgehaald',
    [ReviewSkip.NoAddress]: 'Geen bruikbaar e-mailadres',
    [ReviewSkip.HandedOverTogether]: 'Samen met andere afgesloten',
    [ReviewSkip.NoConsent]: 'Geen melding gezien of bezwaar gemaakt',
    [ReviewSkip.Stopped]: 'Afgemeld',
    [ReviewSkip.AskedRecently]: 'Onlangs al gevraagd',
    [ReviewSkip.NothingToAsk]: 'Niets om te beoordelen',
} as const satisfies Readonly<Record<ReviewSkip, string>>;

async function countSent(
    scope: MedusaContainer,
    period: Period,
): Promise<number> {
    const { from, until } = momentsOf(period);
    const requests = await scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .listReviewRequests(
            { sent_at: { $gte: from, $lt: until } },
            { select: ['id'] },
        );
    return requests.length;
}

async function requestBlocks(
    scope: MedusaContainer,
    now: Date,
): Promise<ReportBlock[]> {
    const today = dayOf(now);
    const [judged, sentToday, sentInDays, messages] = await Promise.all([
        judgeReviewRequests(scope, now),
        countSent(scope, { from: today, to: today }),
        countSent(scope, {
            from: addDays(today, 1 - DAYS_OF_REQUESTS),
            to: today,
        }),
        readSettings(SettingGroup.Messages),
    ]);
    const skips = Map.groupBy(judged, ({ skip }) => skip);
    const isOn = messages.kinds[MessageKind.ReviewRequest];
    return [
        figuresBlock('Verzoeken om een beoordeling', [
            figure('Mail staat', text(isOn ? 'Aan' : 'Uit')),
            figure('Vandaag verstuurd', count(sentToday)),
            figure(
                `Laatste ${DAYS_OF_REQUESTS} dagen verstuurd`,
                count(sentInDays),
            ),
            figure(
                'Kan nu een verzoek krijgen',
                count(skips.get(null)?.length ?? 0),
            ),
        ]),
        tableBlock(
            'Overgeslagen bestellingen',
            ['Reden', 'Bestellingen'],
            Object.values(ReviewSkip).flatMap((skip) => {
                const number = skips.get(skip)?.length ?? 0;
                return number === 0
                    ? []
                    : [[text(SKIP_NAMES[skip]), count(number)]];
            }),
        ),
    ];
}

async function reviewsBlock(
    scope: MedusaContainer,
    period: Period,
): Promise<ReportBlock> {
    const { from, until } = momentsOf(period);
    const reviews = scope.resolve<ReviewsService>(REVIEWS_MODULE);
    const [waiting, received] = await Promise.all([
        reviews.listReviews(
            { state: ReviewState.Waiting },
            { select: ['id'] },
        ),
        reviews.listReviews(
            {
                received_at: { $gte: from, $lt: until },
                state: [ReviewState.Waiting, ReviewState.Approved],
            },
            { select: ['id', 'stars'] },
        ),
    ]);
    const stars = received.flatMap((review) => review.stars ?? []);
    const total = stars.reduce((sum, given) => sum + given, 0);
    return figuresBlock('Beoordelingen', [
        figure('Wacht op controle', count(waiting.length)),
        figure('Nieuw in deze periode', count(received.length)),
        figure(
            'Gemiddeld aantal sterren',
            stars.length === 0
                ? null
                : count(
                      Math.round((total / stars.length) * STARS_DECIMALS) /
                          STARS_DECIMALS,
                  ),
        ),
    ]);
}

export async function readReviewFigures(
    scope: MedusaContainer,
    period: Period,
    now: Date = new Date(),
): Promise<ReportView> {
    const [requests, reviews] = await Promise.all([
        requestBlocks(scope, now),
        reviewsBlock(scope, period),
    ]);
    return buildReport({
        blocks: [...requests, reviews],
        contents:
            'Nieuwe beoordelingen zonder geweigerde. Een beoordeling zonder sterren telt niet mee in het gemiddelde.',
        date: DateName.ReviewDay,
        madeAt: now,
        period,
        title: 'Beoordelingen',
    });
}

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    FormKind,
    RequestAction,
    RequestBox,
} from '@minomarkt/shared/values/requests';
import { subDays, subMinutes } from 'date-fns';

import { doEach, doEachTogether } from '~/lib/do-each';
import { defineJob } from '~/lib/jobs/run-job';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { REQUESTS_MODULE } from '~/modules/requests/index';
import type { RequestsService } from '~/modules/requests/service';
import { sendSignup } from '~/workflows/newsletter/send-signup';
import { signup } from '~/workflows/newsletter/signup';
import { WAITING_STATES } from '~/workflows/newsletter/states';
import { RequestNote } from '~/workflows/requests/request-views';

const SIGNUPS_PER_TURN = 50;
const DAYS_BACK = 7;
const MINUTES_FOR_THE_FORM = 5;

const ENTERS_INBOX = [
    RequestNote.Received,
    RequestNote.FoundReal,
    RequestAction.Restore,
];

export async function findRequestsWithoutSignup(
    scope: MedusaContainer,
): Promise<string[]> {
    const requests = scope.resolve<RequestsService>(REQUESTS_MODULE);
    const now = new Date();
    const asked = await requests.listFormRequests(
        {
            box: RequestBox.Active,
            events: {
                action: ENTERS_INBOX,
                time: {
                    $gte: subDays(now, DAYS_BACK),
                    $lte: subMinutes(now, MINUTES_FOR_THE_FORM),
                },
            },
            form: FormKind.Newsletter,
        },
        { select: ['id'] },
    );
    const ids = asked.map(({ id }) => id);
    if (ids.length === 0) {
        return [];
    }
    const signups = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listNewsletterSignups({ request_id: ids }, { select: ['request_id'] });
    const found = new Set(signups.map((row) => row.request_id));
    return ids.filter((id) => !found.has(id));
}

export async function findDueSignups(
    scope: MedusaContainer,
): Promise<string[]> {
    const due = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listNewsletterSignups(
            {
                next_attempt_at: { $lte: new Date() },
                state: [...WAITING_STATES],
            },
            {
                order: { next_attempt_at: 'ASC' },
                select: ['id'],
                take: SIGNUPS_PER_TURN,
            },
        );
    return due.map(({ id }) => id);
}

export async function sendWaitingSignups(
    scope: MedusaContainer,
): Promise<Readonly<Record<string, number>>> {
    const missing = await findRequestsWithoutSignup(scope);
    const states: Record<string, number> = {};
    await doEach(
        [
            () =>
                doEachTogether(missing, (requestId) =>
                    signup(scope).run({ input: { requestId } }),
                ),
            async () =>
                doEachTogether(
                    await findDueSignups(scope),
                    async (signupId) => {
                        const { result: state } = await sendSignup(scope).run({
                            input: { signupId },
                        });
                        states[state] = (states[state] ?? 0) + 1;
                    },
                ),
        ],
        (work: () => Promise<unknown>) => work(),
    );
    return { missing: missing.length, ...states };
}

const newsletterSignups = defineJob({
    name: 'newsletter-signups',
    times: '*/5 * * * *',
    work: sendWaitingSignups,
});

export default newsletterSignups;

export const config = newsletterSignups.config;

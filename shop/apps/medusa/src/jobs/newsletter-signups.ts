import type { MedusaContainer } from '@medusajs/framework/types';
import {
    FormKind,
    RequestAction,
    RequestBox,
} from '@minomarkt/shared/values/requests';
import { subDays, subMinutes } from 'date-fns';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { PEOPLE_MODULE } from '../modules/people/index.ts';
import type { PeopleService } from '../modules/people/service.ts';
import { REQUESTS_MODULE } from '../modules/requests/index.ts';
import type { RequestsService } from '../modules/requests/service.ts';
import { sendSignup } from '../workflows/newsletter/send-signup.ts';
import { signup } from '../workflows/newsletter/signup.ts';
import { WAITING_STATES } from '../workflows/newsletter/states.ts';
import { RequestNote } from '../workflows/requests/request-notes.ts';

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
        .listNewsletterSignups(
            { request_id: ids },
            { select: ['request_id'] },
        );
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
): Promise<JobResult> {
    const faults: unknown[] = [];
    const missing = await findRequestsWithoutSignup(scope);
    for (const requestId of missing) {
        try {
            await signup(scope).run({ input: { requestId } });
        } catch (fault) {
            faults.push(fault);
        }
    }
    const states: Record<string, number> = {};
    for (const id of await findDueSignups(scope)) {
        try {
            const { result: state } = await sendSignup(scope).run({
                input: { signupId: id },
            });
            states[state] = (states[state] ?? 0) + 1;
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every signup was handled');
    }
    return { missing: missing.length, ...states };
}

const newsletterSignups = defineJob({
    name: 'newsletter-signups',
    times: '*/5 * * * *',
    work: sendWaitingSignups,
});

export default newsletterSignups;

export const config = newsletterSignups.config;

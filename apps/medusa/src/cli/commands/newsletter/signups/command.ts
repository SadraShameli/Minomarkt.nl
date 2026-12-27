import type { MedusaContainer } from '@medusajs/framework/types';
import { Id } from '@minomarkt/shared/shapes/basics';
import {
    FormKind,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { logWork } from '~/cli/log-work';
import { ui } from '~/cli/ui';
import { change, CHANGE_ARGS, type StaffContext } from '~/cli/work';
import {
    findDueSignups,
    findRequestsWithoutSignup,
    sendWaitingSignups,
} from '~/jobs/newsletter-signups';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { REQUESTS_MODULE } from '~/modules/requests/index';
import type { RequestsService } from '~/modules/requests/service';
import { sendSignup } from '~/workflows/newsletter/send-signup';
import { signup } from '~/workflows/newsletter/signup';
import { SIGNUP_LABELS } from '~/workflows/requests/request-views';

const SUBJECT = 'newsletter-signups';
const NOTHING = 'Er wacht geen aanmelding.';

const SignupsInput = z
    .object({ id: Id.optional(), retry: z.boolean().default(false) })
    .refine(({ id, retry }) => id !== undefined || !retry, { path: ['id'] });

type FoundSignup =
    | { readonly signupId: string; readonly state: SignupState }
    | { readonly signupId: null };

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

async function findSignup(
    scope: MedusaContainer,
    id: string,
): Promise<FoundSignup> {
    const [known] = await peopleOf(scope).listNewsletterSignups(
        { $or: [{ id }, { request_id: id }] },
        { select: ['id', 'state'], take: 1 },
    );
    if (known) {
        return { signupId: known.id, state: known.state };
    }
    const [request] = await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests(
            { box: RequestBox.Active, form: FormKind.Newsletter, id },
            { select: ['id'], take: 1 },
        );
    if (!request) {
        throw new Error('Er is geen aanmelding met dit nummer.');
    }
    return { signupId: null };
}

async function sendOne(
    scope: MedusaContainer,
    id: string,
    isRetry: boolean,
): Promise<SignupState> {
    let { signupId } = await findSignup(scope, id);
    if (signupId === null) {
        const { result } = await signup(scope).run({
            input: { requestId: id },
        });
        signupId = result.signupId;
    }
    const { result: state } = await sendSignup(scope).run({
        input: { isRetry, signupId },
    });
    return state;
}

function resultOf(state: SignupState): ActionResult {
    return state === SignupState.Failed
        ? ActionResult.Failed
        : ActionResult.Done;
}

async function sendAll(context: StaffContext): Promise<string[]> {
    const { scope } = context;
    const since = new Date();
    const counts = await logWork(context, SUBJECT, () =>
        sendWaitingSignups(scope),
    );
    const lines = Object.values(SignupState).flatMap((state) =>
        counts[state] === undefined
            ? []
            : [`${SIGNUP_LABELS[state]}: ${String(counts[state])}`],
    );
    if (counts[SignupState.Failed] !== undefined) {
        const failed = await peopleOf(scope).listNewsletterSignups(
            { state: SignupState.Failed, updated_at: { $gte: since } },
            { select: ['id', 'request_id'] },
        );
        const ids = failed.map(
            ({ id, request_id: requestId }) => requestId ?? id,
        );
        throw new Error(
            [...lines, `Kijk deze aanmeldingen na: ${ids.join(', ')}.`].join(
                '\n',
            ),
        );
    }
    return lines.length === 0 ? [NOTHING] : lines;
}

async function lookAtAll(scope: MedusaContainer): Promise<string[]> {
    const [missing, due] = await Promise.all([
        findRequestsWithoutSignup(scope),
        findDueSignups(scope),
    ]);
    const ids = [...missing, ...due];
    return ids.length === 0
        ? [NOTHING]
        : ids.map((id) => `${id}: wordt nu geprobeerd`);
}

async function lookAtOne(
    scope: MedusaContainer,
    id: string,
    isRetry: boolean,
): Promise<string> {
    const found = await findSignup(scope, id);
    if (found.signupId === null) {
        return `${id}: wordt nu geprobeerd`;
    }
    const label = SIGNUP_LABELS[found.state];
    if (found.state === SignupState.Failed) {
        return isRetry
            ? `${id}: ${label}, wordt opnieuw geprobeerd`
            : `${id}: ${label}. Zet --retry erachter als de oorzaak is opgelost.`;
    }
    const isDue = (await findDueSignups(scope)).includes(found.signupId);
    return isDue
        ? `${id}: wordt nu geprobeerd`
        : `${id}: ${label}, er gebeurt nu niets`;
}

export const command = defineCommand({
    args: {
        ...CHANGE_ARGS,
        id: { description: 'Only this request or signup', type: 'string' },
        retry: {
            description: 'Also when it failed for good, together with --id',
            type: 'boolean',
        },
    },
    meta: { description: 'Handle the signups that wait', name: 'signups' },
    run: ({ args }) =>
        change(args, {
            action: StaffAction.JobRun,
            input: SignupsInput,
            preview: async (scope, { id, retry }) =>
                ui.lines(
                    id === undefined
                        ? await lookAtAll(scope)
                        : [await lookAtOne(scope, id, retry)],
                ),
            run: async (context, { id, retry }) => {
                if (id === undefined) {
                    ui.lines(await sendAll(context));
                    return;
                }
                const state = await logWork(
                    context,
                    id,
                    () => sendOne(context.scope, id, retry),
                    resultOf,
                );
                if (state === SignupState.Failed) {
                    throw new Error(
                        `${id}: ${SIGNUP_LABELS[state]}. Kijk de aanvraag en de instellingen van Brevo na.`,
                    );
                }
                ui.lines([`${id}: ${SIGNUP_LABELS[state]}`]);
            },
        }),
});

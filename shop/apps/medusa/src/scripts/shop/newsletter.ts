import type { MedusaContainer } from '@medusajs/framework/types';
import { newsletterTemplate } from '@minomarkt/emails/messages/customers/newsletter-template';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import {
    FormKind,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import {
    findDueSignups,
    findRequestsWithoutSignup,
    sendWaitingSignups,
} from '../../jobs/newsletter-signups.ts';
import { openBrevo } from '../../lib/brevo/client.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { REQUESTS_MODULE } from '../../modules/requests/index.ts';
import type { RequestsService } from '../../modules/requests/service.ts';
import { logFault } from '../../workflows/customers/staff-act.ts';
import { readShopDetails } from '../../workflows/messages/shop-details.ts';
import { prepareTemplate } from '../../workflows/newsletter/prepare-template.ts';
import { sendSignup } from '../../workflows/newsletter/send-signup.ts';
import { signup } from '../../workflows/newsletter/signup.ts';
import { SIGNUP_LABELS } from '../../workflows/requests/request-views.ts';
import {
    type CommandContext,
    defineCommand,
    defineWork,
    NoInput,
    personFrom,
} from '../shop-runner/define-command.ts';
import { logWork } from '../shop-runner/log-work.ts';

const SUBJECT = 'newsletter-signups';
const RETRY = 'retry';
const NOTHING = 'Er wacht geen aanmelding.';
const ONLY_LIVE =
    'Dit kan alleen op de live site: de links en afbeeldingen in de mail wijzen naar deze site. Bekijk de mail met "newsletter template export".';

const SignupsInput = z
    .strictObject({
        id: Id.optional(),
        words: z.tuple([z.literal(RETRY)]).optional(),
    })
    .refine(({ id, words }) => id !== undefined || words === undefined, {
        path: ['id'],
    });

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

async function sendAll(context: CommandContext): Promise<string[]> {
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
            : `${id}: ${label}. Zet "retry" erachter als de oorzaak is opgelost.`;
    }
    const isDue = (await findDueSignups(scope)).includes(found.signupId);
    return isDue
        ? `${id}: wordt nu geprobeerd`
        : `${id}: ${label}, er gebeurt nu niets`;
}

export default defineCommand({
    summary: 'Nieuwsbrief',
    works: {
        signups: defineWork({
            action: StaffAction.JobRun,
            changes: true,
            input: SignupsInput,
            run: async (context, { id, words }) => {
                if (id === undefined) {
                    return { lines: await sendAll(context) };
                }
                const state = await logWork(
                    context,
                    id,
                    () => sendOne(context.scope, id, words !== undefined),
                    resultOf,
                );
                if (state === SignupState.Failed) {
                    throw new Error(
                        `${id}: ${SIGNUP_LABELS[state]}. Kijk de aanvraag en de instellingen van Brevo na.`,
                    );
                }
                return { lines: [`${id}: ${SIGNUP_LABELS[state]}`] };
            },
            summary:
                'Verwerkt de aanmeldingen die wachten: [id=<aanvraag of aanmelding>] [retry, voor een mislukte met id=]',
            test: async ({ scope }, { id, words }) => ({
                lines:
                    id === undefined
                        ? await lookAtAll(scope)
                        : [await lookAtOne(scope, id, words !== undefined)],
            }),
        }),
        template: defineWork({
            action: StaffAction.SettingsChange,
            changes: true,
            input: NoInput,
            run: async (context) => {
                const { scope } = context;
                if (readMode() !== ShopMode.Live) {
                    throw new Error(ONLY_LIVE);
                }
                if ((await openBrevo()) === null) {
                    throw new Error(
                        'Vul eerst bij de instellingen de sleutel en de lijst van Brevo in.',
                    );
                }
                const act = {
                    channel: Channel.System,
                    person: personFrom(context),
                };
                const { templateId } = await logFault(
                    scope,
                    act,
                    {
                        action: StaffAction.SettingsChange,
                        subject: SettingGroup.Newsletter,
                    },
                    async () => {
                        const { result } = await prepareTemplate(scope).run({
                            input: act,
                        });
                        return result;
                    },
                );
                return {
                    lines: [
                        `De bevestigingsmail staat klaar bij Brevo als template ${templateId}.`,
                    ],
                };
            },
            summary:
                'Zet de bevestigingsmail van de nieuwsbrief bij Brevo, of werkt hem bij',
            test: async () => {
                const { name, sender, subject } = await newsletterTemplate(
                    await readShopDetails(),
                );
                return {
                    lines: [
                        `Bij Brevo zou de mail "${name}" worden gemaakt of bijgewerkt.`,
                        `Onderwerp: ${subject}`,
                        `Afzender: ${sender.name} <${sender.email}>`,
                        ...(readMode() === ShopMode.Live ? [] : [ONLY_LIVE]),
                    ],
                };
            },
        }),
        'template export': defineWork({
            changes: false,
            input: NoInput,
            run: async () => {
                const { html } = await newsletterTemplate(
                    await readShopDetails(),
                );
                return { lines: [html] };
            },
            summary: 'Toont de bevestigingsmail als HTML en verstuurt niets',
        }),
    },
});

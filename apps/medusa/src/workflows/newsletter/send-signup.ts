import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import { LimitName } from '@minomarkt/shared/limits';
import { localizedPath } from '@minomarkt/shared/locale-path';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type { Locale } from '@minomarkt/shared/values/locale';
import { LinkKind } from '@minomarkt/shared/values/people';
import { RequestBox, SignupState } from '@minomarkt/shared/values/requests';

import { countAttempt, giveBackAttempt, isReached } from '~/api/limits/count';
import { readEnvironment } from '~/environment';
import {
    type BrevoAnswer,
    BrevoResult,
    ContactStanding,
} from '~/lib/brevo/answers';
import { type Brevo, type BrevoContact, openBrevo } from '~/lib/brevo/client';
import { SmallLock, underSmallLock } from '~/lib/locks';
import type { NewsletterSignup } from '~/modules/people/models/newsletter-signup';
import { peopleOf } from '~/modules/people/people-of';
import { REQUESTS_MODULE } from '~/modules/requests/index';
import type { RequestsService } from '~/modules/requests/service';

import { ConsentText, switchAccountsOn } from './account-consent';
import {
    answered,
    cancelled,
    claimed,
    failed,
    isDue,
    mayBeTried,
    postponed,
    type SignupProgress,
    started,
    unclaimed,
} from './states';

const EVERYBODY = 'everybody';
const CONFIRMED_PAGE = '/nieuwsbrief/bevestigd/';

const ALREADY_THERE: BrevoAnswer = {
    result: BrevoResult.Accepted,
    status: 200,
    waitSeconds: null,
};

const INVITED_ENOUGH: BrevoAnswer = {
    result: BrevoResult.Invited,
    status: null,
    waitSeconds: null,
};

type Signup = InferTypeOf<typeof NewsletterSignup>;

export interface SignupInput {
    readonly isRetry?: boolean;
    readonly signupId: string;
}

async function findSignup(
    scope: MedusaContainer,
    id: string,
): Promise<Signup | null> {
    const [signup] = await peopleOf(scope).listNewsletterSignups(
        { id },
        { take: 1 },
    );
    return signup ?? null;
}

async function save(
    scope: MedusaContainer,
    id: string,
    { attempts, last_answer, list, next_attempt_at, state }: SignupProgress,
): Promise<SignupState> {
    await peopleOf(scope).updateNewsletterSignups({
        attempts,
        id,
        last_answer,
        list,
        next_attempt_at,
        state,
    });
    return state;
}

async function readAskedLanguage(
    scope: MedusaContainer,
    { contact: email, language, request_id: requestId }: Signup,
): Promise<Locale | null> {
    if (requestId === null) {
        if (language !== null) {
            return StoredLocale.parse(language);
        }
        const [profile] = email
            ? await peopleOf(scope).listCustomerProfiles(
                  { confirmed_email: email },
                  { select: ['id', 'language'], take: 1 },
              )
            : [];
        return StoredLocale.parse(profile?.language);
    }
    const [request] = await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests(
            { box: RequestBox.Active, id: requestId },
            { select: ['id', 'language'], take: 1 },
        );
    return request === undefined ? null : StoredLocale.parse(request.language);
}

interface OwnAccount {
    readonly firstName: string | null;
    readonly isConfirmed: boolean;
}

async function readAccount(
    scope: MedusaContainer,
    { request_id: requestId }: Signup,
    email: string,
): Promise<OwnAccount | null> {
    if (requestId !== null) {
        return null;
    }
    const [[customer], [profile]] = await Promise.all([
        scope
            .resolve(Modules.CUSTOMER)
            .listCustomers(
                { email, has_account: true },
                { select: ['first_name'], take: 1 },
            ),
        peopleOf(scope).listCustomerProfiles(
            { confirmed_email: email },
            { select: ['id'], take: 1 },
        ),
    ]);
    return {
        firstName: customer?.first_name ?? null,
        isConfirmed: profile !== undefined,
    };
}

async function sendInvitation(
    scope: MedusaContainer,
    brevo: Brevo,
    id: string,
    contact: BrevoContact,
    locale: Locale,
): Promise<BrevoAnswer> {
    const { code } = await peopleOf(scope).makeLink({
        kind: LinkKind.Newsletter,
        subject: id,
        target: null,
    });
    const address = new URL(
        localizedPath(CONFIRMED_PAGE, locale),
        readEnvironment().SITE_ADDRESS,
    );
    address.searchParams.set('code', code);
    return brevo.invite(contact, address.href, locale);
}

async function invite(
    scope: MedusaContainer,
    brevo: Brevo,
    id: string,
    contact: BrevoContact,
    locale: Locale,
): Promise<BrevoAnswer | null> {
    const { email } = contact;
    const own = await countAttempt(LimitName.NewsletterInvite, email);
    if (!own.allowed) {
        return INVITED_ENOUGH;
    }
    const total = await countAttempt(
        LimitName.NewsletterInviteTotal,
        EVERYBODY,
    );
    if (!total.allowed) {
        await giveBackAttempt(LimitName.NewsletterInvite, email);
        return null;
    }
    const answer = await sendInvitation(scope, brevo, id, contact, locale);
    if (answer.result !== BrevoResult.Invited && answer.status !== null) {
        await giveBackAttempt(LimitName.NewsletterInvite, email);
        await giveBackAttempt(LimitName.NewsletterInviteTotal, EVERYBODY);
    }
    return answer;
}

async function askBrevo(
    scope: MedusaContainer,
    brevo: Brevo,
    signup: Signup,
    email: string,
    locale: Locale,
): Promise<BrevoAnswer | null> {
    const standing = await brevo.readStanding(email);
    if (!standing.ok) {
        return standing.answer;
    }
    if (standing.value === ContactStanding.Subscribed) {
        return ALREADY_THERE;
    }
    const account = await readAccount(scope, signup, email);
    const contact: BrevoContact = {
        email,
        ...(account?.firstName && { firstName: account.firstName }),
    };
    return standing.value === ContactStanding.Unknown && account?.isConfirmed
        ? brevo.addToList(contact)
        : invite(scope, brevo, signup.id, contact, locale);
}

function reportFailure(id: string, progress: SignupProgress): void {
    captureError(
        new Error(
            `The newsletter signup ${id} failed after ` +
                `${progress.attempts} attempts: ${progress.last_answer}`,
        ),
    );
}

async function carryOn(
    scope: MedusaContainer,
    signup: Signup,
): Promise<SignupState> {
    const { contact: email, id } = signup;
    if (!isDue(signup, new Date())) {
        return signup.state;
    }
    const locale = await readAskedLanguage(scope, signup);
    if (email === null || locale === null) {
        return save(scope, id, cancelled(signup));
    }
    const brevo = await openBrevo();
    if (
        !brevo?.canInvite ||
        !(await isReached(LimitName.NewsletterInviteTotal, EVERYBODY)).allowed
    ) {
        return save(scope, id, postponed(signup, new Date()));
    }
    if (!mayBeTried(signup, brevo.list)) {
        reportFailure(id, signup);
        return save(scope, id, failed(signup));
    }
    const claim = claimed(signup, brevo.list, new Date());
    await save(scope, id, claim);
    const answer = await askBrevo(scope, brevo, signup, email, locale);
    const progress =
        answer === null
            ? unclaimed(claim, new Date())
            : answered(claim, answer, new Date());
    if (progress.state === SignupState.Failed) {
        reportFailure(id, progress);
    }
    if (progress.state === SignupState.Accepted && signup.request_id === null) {
        await switchAccountsOn(
            scope,
            { email, emailKey: signup.email_key },
            { at: new Date(), text: ConsentText.Account },
        );
    }
    return save(scope, id, progress);
}

function startAgain(signup: Signup): Signup {
    return signup.state === SignupState.Failed
        ? { ...signup, ...started(new Date()) }
        : signup;
}

export async function attemptSignup(
    scope: MedusaContainer,
    id: string,
    isRetry = false,
): Promise<SignupState> {
    const found = await findSignup(scope, id);
    if (found === null) {
        return SignupState.Cancelled;
    }
    return underSmallLock(
        scope,
        SmallLock.newsletter(found.email_key),
        async () => {
            const signup = await findSignup(scope, id);
            return signup === null
                ? SignupState.Cancelled
                : carryOn(scope, isRetry ? startAgain(signup) : signup);
        },
    );
}

const attemptSignupStep = createStep(
    { maxRetries: 0, name: 'attempt-signup' },
    async ({ isRetry, signupId }: SignupInput, { container }) =>
        new StepResponse(await attemptSignup(container, signupId, isRetry)),
);

export const sendSignup = createWorkflow(
    'send-signup',
    (input: WorkflowData<SignupInput>) =>
        new WorkflowResponse(attemptSignupStep(input)),
);

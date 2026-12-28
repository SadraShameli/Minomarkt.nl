import {
    authenticate,
    defineMiddlewares,
    getAuthContextFromJwtToken,
    getHttpResponseFromError,
} from '@medusajs/framework/http';
import type {
    AuthContext,
    MedusaNextFunction,
    MedusaRequest,
    MedusaResponse,
    MiddlewareRoute,
} from '@medusajs/framework/http';
import {
    ContainerRegistrationKeys,
    MedusaError,
} from '@medusajs/framework/utils';
import { forgetHeaders, nameCaller } from '@minomarkt/observability/caller';
import { captureError } from '@minomarkt/observability/logger';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { asError } from '~/lib/as-error';
import { PAGE_PERSON } from '~/lib/page-person';
import { readProblem, throwProblem } from '~/lib/problem';
import { throwUnauthorized } from '~/lib/session';
import {
    readCustomer,
    requireCustomer,
    type SignedInCustomer,
} from '~/modules/people/access/require-customer';
import { actorOf, logView, writeRefused } from '~/modules/staff/access/log';
import {
    LOG_DETAILS,
    LoggedAction,
    LogSubject,
} from '~/modules/staff/access/log-details';
import {
    hasRole,
    noteAdmitted,
    requireStaff,
    requireStaffSettingUp,
} from '~/modules/staff/access/require-staff';
import { problemInLanguage } from '~/workflows/menu/problem-in-language';

import { applyLimits } from './limits/apply';
import { hasSiteKey } from './limits/visitor';
import { findRule, RULES } from './rules/index';
import { Access, Method } from './rules/types';
import type { Rule, StaffRule } from './rules/types';
import { languageOf } from './store/shop/visitor';

const DASHBOARD = '/app';
const STAFF = '/admin';
const OWN_STAFF = '/admin/shop';
const STORE = '/store';
const SITE_ONLY = ['/internal', STORE];
const SIGN_IN_BY_NAME = '/auth/user';

const STAFF_ACTOR = 'user';
const CUSTOMER_ACTOR = 'customer';

const READING: ReadonlySet<string> = new Set([Method.Get, 'HEAD']);

const UNAVAILABLE = 503;
const UNAVAILABLE_TEXT =
    'De winkel is even niet bereikbaar. Probeer het zo nog eens.';

const REFUSED = 400;
const BROKEN = 500;

const DUTCH_OF_MEDUSA: Readonly<Record<string, string>> = {
    'Invalid MFA challenge code': 'Deze code klopt niet.',
    'Invalid MFA verification code': 'Deze code klopt niet.',
    'Invalid email or password': 'E-mailadres of wachtwoord klopt niet.',
    'MFA challenge has expired':
        'Dit duurde te lang. Ga terug en log opnieuw in.',
    'MFA challenge has too many failed attempts':
        'Te vaak een verkeerde code. Ga terug en log opnieuw in.',
    'Too many failed MFA attempts. Try again later.':
        'Te vaak een verkeerde code. Probeer het later opnieuw.',
};

const STATUS_OF: Readonly<Partial<Record<ProblemCode, number>>> = {
    [ProblemCode.AlreadyDone]: 409,
    [ProblemCode.Busy]: 409,
    [ProblemCode.ChangedMeanwhile]: 409,
    [ProblemCode.ConfirmationUsed]: 409,
    [ProblemCode.NeedsConfirmation]: 409,
    [ProblemCode.NotAllowed]: 403,
    [ProblemCode.NotFound]: 404,
    [ProblemCode.SecondStepNeeded]: 403,
    [ProblemCode.SignInFailed]: 401,
    [ProblemCode.TooManyAttempts]: 429,
    [ProblemCode.WrongPassword]: 401,
};

type Call = MedusaRequest & { auth_context?: AuthContext };

interface KeptSession {
    auth_context?: AuthContext;
}

interface Visit {
    readonly address: string;
    readonly rule: Rule | null;
}

interface Caller extends Partial<SignedInCustomer> {
    readonly person?: StaffPerson;
}

function decode(path: string): string | null {
    try {
        return `/${path
            .split('/')
            .filter((segment) => segment !== '')
            .map(decodeURIComponent)
            .join('/')}`;
    } catch {
        return null;
    }
}

export function readVisit({
    method,
    path,
}: Pick<MedusaRequest, 'method' | 'path'>): Visit {
    const address = decode(path);
    if (address === null) {
        return { address: path, rule: null };
    }
    const rule = findRule(method, address);
    return {
        address,
        rule: rule === findRule(method, path) ? rule : null,
    };
}

function isUnder(address: string, start: string): boolean {
    return `${address.toLowerCase()}/`.startsWith(`${start}/`);
}

function isUnauthorized(error: unknown): boolean {
    return (
        MedusaError.isMedusaError(error) &&
        error.type === MedusaError.Types.UNAUTHORIZED
    );
}

function readWho(
    request: Call,
    response: MedusaResponse,
    actor: string,
): Promise<void> {
    const read = authenticate(actor, ['session', 'bearer'], {
        allowUnauthenticated: true,
    });
    return new Promise((resolve, reject) => {
        Promise.resolve(
            read(request, response, (fault?: unknown) =>
                fault === undefined ? resolve() : reject(asError(fault)),
            ),
        ).catch(reject);
    });
}

function readToken({ headers, scope }: Call): AuthContext | null {
    const { http } = scope.resolve(
        ContainerRegistrationKeys.CONFIG_MODULE,
    ).projectConfig;
    return getAuthContextFromJwtToken(
        headers.authorization,
        http.jwtSecret ?? '',
        ['bearer'],
        ['*'],
        http.jwtPublicKey,
        http.jwtVerifyOptions ?? http.jwtOptions,
    );
}

async function stillCounts(
    { scope }: Call,
    auth: AuthContext,
): Promise<boolean> {
    if (auth.actor_type !== STAFF_ACTOR) {
        return false;
    }
    if (!auth.actor_id) {
        return true;
    }
    try {
        await requireStaffSettingUp(scope, auth);
        return true;
    } catch (error) {
        if (isUnauthorized(error)) {
            return false;
        }
        throw error;
    }
}

function sessionOf({
    session,
}: {
    readonly session?: KeptSession;
}): KeptSession | undefined {
    return session;
}

async function refuseOldSignIn(request: Call): Promise<void> {
    const session = sessionOf(request);
    const kept = session?.auth_context;
    if (session && kept && !(await stillCounts(request, kept))) {
        delete session.auth_context;
    }
    const token = readToken(request);
    if (token && !(await stillCounts(request, token))) {
        throwUnauthorized();
    }
}

async function logRefusal(
    { method, scope }: Call,
    address: string,
    person: StaffPerson,
): Promise<void> {
    if (READING.has(method) && !isUnder(address, OWN_STAFF)) {
        return;
    }
    const details = LOG_DETAILS[LoggedAction.AddressOpen].safeParse({
        address,
        method,
        problem: ProblemCode.NotAllowed,
    });
    if (details.success) {
        await writeRefused(scope, actorOf(person), {
            action: LoggedAction.AddressOpen,
            channel: Channel.Dashboard,
            details: details.data,
            subject: null,
        });
    }
}

async function requireRuleRole(
    request: Call,
    address: string,
    { action, role }: StaffRule,
): Promise<StaffPerson> {
    const person = await requireStaff(
        request.scope,
        request.auth_context,
        action,
    );
    if (!hasRole(person, role)) {
        await logRefusal(request, address, person);
        throwProblem(ProblemCode.NotAllowed, {});
    }
    return person;
}

async function refuseUnknown(
    request: Call,
    response: MedusaResponse,
    address: string,
): Promise<false> {
    if (!isUnder(address, STAFF)) {
        response.sendStatus(404);
        return false;
    }
    const person = await requireStaffSettingUp(
        request.scope,
        request.auth_context,
    );
    await logRefusal(request, address, person);
    return throwProblem(ProblemCode.NotAllowed, {});
}

function requireOwnerOfPage(
    request: Call,
    response: MedusaResponse,
    { customerId }: SignedInCustomer,
): void {
    const owner = request.get(PAGE_PERSON);
    if (owner === undefined) {
        return;
    }
    if (owner !== customerId) {
        throwProblem(ProblemCode.ChangedMeanwhile, {
            at: null,
            person: null,
            start: null,
            state: null,
        });
    }
    response.set(PAGE_PERSON, customerId);
}

async function readGuestOrCustomer(
    request: Call,
    response: MedusaResponse,
): Promise<Caller> {
    await readWho(request, response, CUSTOMER_ACTOR);
    const customer = await readCustomer(request.scope, request.auth_context);
    if (customer === null) {
        delete request.auth_context;
        return {};
    }
    requireOwnerOfPage(request, response, customer);
    return customer;
}

async function requireOwnPage(request: Call): Promise<void> {
    const pageOf = request.get(PAGE_PERSON);
    if (pageOf === undefined) {
        return;
    }
    const person = await requireStaffSettingUp(
        request.scope,
        request.auth_context,
    );
    if (person.id !== pageOf) {
        throwUnauthorized();
    }
    noteAdmitted(request.auth_context, person);
}

async function readCaller(
    request: Call,
    response: MedusaResponse,
    address: string,
    rule: Rule,
): Promise<Caller> {
    switch (rule.role) {
        case Role.Owner:
        case Role.Staff:
        case Access.SettingUp: {
            if (!request.auth_context) {
                await readWho(request, response, STAFF_ACTOR);
            }
            await requireOwnPage(request);
            const person =
                rule.role === Role.Owner || rule.role === Role.Staff
                    ? await requireRuleRole(request, address, rule)
                    : await requireStaffSettingUp(
                          request.scope,
                          request.auth_context,
                      );
            noteAdmitted(request.auth_context, person);
            return { person };
        }
        case Access.Customer: {
            await readWho(request, response, CUSTOMER_ACTOR);
            const customer = await requireCustomer(
                request.scope,
                request.auth_context,
            );
            requireOwnerOfPage(request, response, customer);
            return customer;
        }
        case Access.GuestOrCustomer: {
            return readGuestOrCustomer(request, response);
        }
        case Access.StaffSignIn: {
            if (
                !isUnder(rule.address, SIGN_IN_BY_NAME) &&
                rule.method !== Method.Delete
            ) {
                await refuseOldSignIn(request);
            }
            return {};
        }
        case Access.Invited:
        case Access.Machine:
        case Access.Open:
        case Access.Site: {
            return {};
        }
    }
}

function needsSiteKey(address: string, { role }: Rule): boolean {
    return (
        role === Access.Site ||
        role === Access.Customer ||
        role === Access.GuestOrCustomer ||
        SITE_ONLY.some((start) => isUnder(address, start))
    );
}

function refuseTooManyRows({ query }: Call, rule: Rule): void {
    if (!('mostRows' in rule) || rule.mostRows === undefined) {
        return;
    }
    const wanted = z.coerce
        .number()
        .int()
        .max(rule.mostRows)
        .optional()
        .safeParse(query.limit);
    if (!wanted.success) {
        throwProblem(ProblemCode.DetailsMissing, {
            fields: [{ fault: DetailFault.Invalid, field: 'limit' }],
        });
    }
}

function subjectOfView(address: string, rule: Rule): string | undefined {
    const place = rule.address
        .split('/')
        .findIndex((segment) => segment.startsWith(':'));
    return LogSubject.safeParse(address.split('/')[place]).data;
}

async function logIfView(
    { scope }: Call,
    address: string,
    rule: Rule,
    person: StaffPerson | undefined,
): Promise<void> {
    if (!person || !('view' in rule) || !rule.view) {
        return;
    }
    const screen = rule.address.slice(1).replaceAll('/', '-');
    await logView(scope, {
        channel: Channel.Dashboard,
        person: actorOf(person),
        screen,
        subject: subjectOfView(address, rule) ?? screen,
    });
}

async function mayPass(
    request: Call,
    response: MedusaResponse,
): Promise<boolean> {
    const { address, rule } = readVisit(request);
    if (isUnder(address, DASHBOARD)) {
        return true;
    }
    if (rule === null) {
        return refuseUnknown(request, response, address);
    }
    if (needsSiteKey(address, rule) && !hasSiteKey(request)) {
        response.sendStatus(404);
        return false;
    }
    const caller = await readCaller(request, response, address, rule);
    const { customerId, person } = caller;
    const callerId = customerId ?? person?.id;
    if (callerId !== undefined) {
        nameCaller(callerId);
    }
    refuseTooManyRows(request, rule);
    const isWithinLimits = await applyLimits({
        customerId,
        request,
        response,
        rule,
        staffId: person?.id,
    });
    if (isWithinLimits) {
        await logIfView(request, address, rule, person);
    }
    return isWithinLimits;
}

export async function guard(
    request: Call,
    response: MedusaResponse,
    next: MedusaNextFunction,
): Promise<void> {
    let passes: boolean;
    try {
        if (!hasSiteKey(request)) {
            forgetHeaders();
        }
        passes = await mayPass(request, response);
    } catch (error) {
        if (readProblem(error) || isUnauthorized(error)) {
            throw error;
        }
        captureError(error);
        response.status(UNAVAILABLE).json({ message: UNAVAILABLE_TEXT });
        return;
    }
    if (passes) {
        next();
    }
}

export function bodyRoutes(rules: readonly Rule[]): MiddlewareRoute[] {
    return rules.flatMap(({ address, body, method }) =>
        body === undefined
            ? []
            : [{ bodyParser: body, matcher: address, methods: [method] }],
    );
}

function inDutch(error: unknown): unknown {
    const text = MedusaError.isMedusaError(error)
        ? DUTCH_OF_MEDUSA[error.message]
        : undefined;
    return MedusaError.isMedusaError(error) && text !== undefined
        ? new MedusaError(error.type, text)
        : error;
}

async function answerInLanguage(
    { scope }: MedusaRequest,
    response: MedusaResponse,
    {
        language,
        problem,
        status,
    }: {
        readonly language: Locale;
        readonly problem: ShopProblem;
        readonly status: number;
    },
): Promise<void> {
    let shown = problem;
    try {
        shown = await problemInLanguage(scope, language, problem);
    } catch (error) {
        captureError(error);
    }
    response.status(status).json(shown);
}

export function answerError(
    error: unknown,
    request: MedusaRequest,
    response: MedusaResponse,
    _next: MedusaNextFunction,
): void {
    if (error instanceof URIError) {
        response.sendStatus(REFUSED);
        return;
    }
    const problem = readProblem(error);
    if (problem === null) {
        const { body, statusCode } = getHttpResponseFromError(inDutch(error));
        if (statusCode >= BROKEN) {
            captureError(error, { tag: 'api' });
        }
        response.status(statusCode).json(body);
        return;
    }
    const status = STATUS_OF[problem.code] ?? REFUSED;
    const language = languageOf(request);
    if (language === DEFAULT_LOCALE || !isUnder(request.path, STORE)) {
        response.status(status).json(problem);
        return;
    }
    void answerInLanguage(request, response, { language, problem, status });
}

export default defineMiddlewares({
    errorHandler: answerError,
    routes: [{ matcher: '/', middlewares: [guard] }, ...bodyRoutes(RULES)],
});

import { setTimeout as wait } from 'node:timers/promises';

import type {
    AuthContext,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import {
    LimitCounts,
    LimitName,
    LIMITS,
    LimitSubject,
    LimitText,
    WithoutCounter,
} from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/problems';
import { Channel } from '@minomarkt/shared/values/people';
import { FormKind } from '@minomarkt/shared/values/requests';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { emailOf } from '~/lib/email-of';

import { Access, Method, ProofPlace } from '../rules/types.ts';
import type { Proof, Rule } from '../rules/types.ts';
import {
    answerWithoutCounter,
    countAttempt,
    giveBackAttempt,
    isReached,
    keyOf,
} from './count.ts';
import type { LimitAnswer } from './count.ts';
import { readVisitor } from './visitor.ts';

const SHOP_ADDRESS = '/admin/shop/';

const ORDER_SEARCH = '/admin/shop/orders/search';

const COUNTER_ACTIONS: ReadonlySet<StaffAction> = new Set([
    StaffAction.AvailabilitySet,
    StaffAction.OrderCancel,
    StaffAction.OrderCancelMany,
    StaffAction.OrderCorrectStep,
    StaffAction.OrderDelay,
    StaffAction.OrderHandOverMany,
    StaffAction.OrderMove,
    StaffAction.OrderNote,
    StaffAction.OrderStep,
    StaffAction.OrderStepMany,
    StaffAction.PrintAgain,
    StaffAction.PrintJob,
]);

const COUNTER_ADDRESSES: ReadonlySet<string> = new Set([
    '/admin/shop/board',
    '/admin/shop/confirmations/cancel',
    '/admin/shop/orders/:id',
    '/admin/shop/pickup/days/:day',
    '/admin/shop/printing/board',
]);

const STAFF_PASSWORD_LINK = '/auth/user/emailpass/reset-password';
const OWN_REFRESH = '1';

const UNAUTHORIZED = 401;
const BUSY = 409;
const TOO_MANY = 429;

const SIGN_IN_TEXT =
    'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.';
const GENERAL_TEXT = 'Te veel aanvragen. Probeer het later opnieuw.';

const FIRST_ANSWER_TAG = 'reorder-click';
const PAUSE_IN_MS = 200;
const PAUSES = 50;

const fields = z.record(z.string(), z.unknown());
const keptAnswer = z.object({
    body: z.unknown().optional(),
    status: z.number(),
});

export interface LimitedCall {
    readonly customerId?: string;
    readonly request: MedusaRequest & { readonly auth_context?: AuthContext };
    readonly response: MedusaResponse;
    readonly rule: Rule;
    readonly staffId?: string;
}

function readText(source: unknown, name: string): string | null {
    const value = fields.safeParse(source).data?.[name];
    return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function join(...parts: readonly (string | null | undefined)[]): string | null {
    return parts.every((part) => typeof part === 'string')
        ? parts.join('|')
        : null;
}

function readProof(request: MedusaRequest, proof: Proof): string | null {
    switch (proof.place) {
        case ProofPlace.Body: {
            return readText(request.body, proof.name);
        }
        case ProofPlace.Header: {
            return request.get(proof.name) ?? null;
        }
        case ProofPlace.Query: {
            return readText(request.query, proof.name);
        }
    }
}

function visitorSubject({ request, rule }: LimitedCall): string | null {
    const visitor = readVisitor(request, rule.address);
    if (visitor !== null || rule.role !== Access.Machine) {
        return visitor;
    }
    return join('proof', readProof(request, rule.proof));
}

function formOf({ request, rule }: LimitedCall): string {
    const asked = readText(request.body, 'form');
    const form = Object.values(FormKind).find((kind) => kind === asked);
    return form === undefined ? rule.address : `${rule.address}|${form}`;
}

function typedAddress({ request, rule }: LimitedCall): string | null {
    const field = rule.address === STAFF_PASSWORD_LINK ? 'identifier' : 'email';
    return readText(request.body, field)?.trim().toLowerCase() ?? null;
}

async function ownAddress({
    customerId,
    request,
}: LimitedCall): Promise<string | null> {
    if (customerId === undefined) {
        return null;
    }
    const customer = await request.scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['email'] });
    return emailOf(customer)?.toLowerCase() ?? null;
}

function orderAgainSubject({ request }: LimitedCall): string | null {
    const [address = ''] = request.originalUrl.split('?', 1);
    const signedIn = request.auth_context?.actor_id ?? '';
    const person =
        signedIn === ''
            ? (readText(request.body, 'cartId') ??
              readText(request.body, 'key'))
            : signedIn;
    return join(person, address);
}

async function subjectOf(
    name: LimitName,
    call: LimitedCall,
): Promise<string | null> {
    const { customerId, rule, staffId } = call;
    const { subject } = LIMITS[name];
    const isCustomer = rule.role === Access.Customer;
    switch (subject) {
        case LimitSubject.Visitor: {
            return visitorSubject(call);
        }
        case LimitSubject.VisitorAndForm: {
            return join(visitorSubject(call), formOf(call));
        }
        case LimitSubject.AccountName: {
            return isCustomer ? ownAddress(call) : typedAddress(call);
        }
        case LimitSubject.Email: {
            return isCustomer && !rule.limit?.includes(LimitName.EmailChange)
                ? ownAddress(call)
                : typedAddress(call);
        }
        case LimitSubject.Customer: {
            return customerId ?? null;
        }
        case LimitSubject.OrderAgain: {
            return orderAgainSubject(call);
        }
        case LimitSubject.StaffAction: {
            return join(
                staffId,
                Channel.Dashboard,
                ('action' in rule ? rule.action : undefined) ?? rule.address,
            );
        }
        case LimitSubject.StaffScreen: {
            return join(staffId, Channel.Dashboard, rule.address);
        }
        case LimitSubject.Everybody:
        case LimitSubject.StaffMember: {
            throw new Error(
                `${name} counts in the work of its part, not in the rule of ${rule.address}`,
            );
        }
    }
}

export function limitsOf({
    request,
    rule,
}: Pick<LimitedCall, 'request' | 'rule'>): readonly LimitName[] {
    if (rule.limit !== undefined) {
        return rule.limit;
    }
    const isAtCounter =
        COUNTER_ADDRESSES.has(rule.address) ||
        ('action' in rule &&
            rule.action !== undefined &&
            COUNTER_ACTIONS.has(rule.action));
    if ('view' in rule && rule.view) {
        if (isAtCounter) {
            return [LimitName.CounterView];
        }
        if (request.get('x-own-refresh') === OWN_REFRESH) {
            return [LimitName.AdminOwnRefresh];
        }
        return [
            rule.address === ORDER_SEARCH
                ? LimitName.AdminPersonList
                : LimitName.AdminPersonalData,
        ];
    }
    return rule.address.startsWith(SHOP_ADDRESS) && rule.method !== Method.Get
        ? [isAtCounter ? LimitName.CounterWork : LimitName.AdminInteraction]
        : [];
}

function whenAnswered(
    { response }: LimitedCall,
    work: (status: number) => Promise<unknown> | undefined,
): void {
    response.once('finish', () => {
        void work(response.statusCode);
    });
}

async function countCall(
    name: LimitName,
    subject: string,
    call: LimitedCall,
): Promise<LimitAnswer> {
    const { counts } = LIMITS[name];
    if (counts === LimitCounts.Every) {
        return countAttempt(name, subject);
    }
    if (counts === LimitCounts.Wrong && call.rule.role === Access.Machine) {
        whenAnswered(call, (status) =>
            status === UNAUTHORIZED ? countAttempt(name, subject) : undefined,
        );
        return isReached(name, subject);
    }
    const answer = await countAttempt(name, subject);
    whenAnswered(call, (status) => {
        const stays =
            counts === LimitCounts.Wrong
                ? status === UNAUTHORIZED
                : status < 400 || status >= 500;
        return stays ? undefined : giveBackAttempt(name, subject);
    });
    return answer;
}

function send(
    { response }: LimitedCall,
    status: number,
    problem: ShopProblem & { readonly message?: string },
): void {
    response.status(status).json(problem);
}

function messageOnSignInPage(
    { rule }: LimitedCall,
    limit: LimitName,
): { readonly message?: string } {
    if (rule.role !== Access.StaffSignIn) {
        return {};
    }
    const isSignIn = LIMITS[limit].text === LimitText.SignIn;
    return { message: isSignIn ? SIGN_IN_TEXT : GENERAL_TEXT };
}

function refuse(
    call: LimitedCall,
    limit: LimitName,
    waitSeconds: number,
): void {
    call.response.set('Retry-After', String(waitSeconds));
    send(call, TOO_MANY, {
        ...messageOnSignInPage(call, limit),
        code: ProblemCode.TooManyAttempts,
        values: { limit, waitSeconds },
    });
}

function keepFirstAnswer(call: LimitedCall, key: string): void {
    const { request, response } = call;
    const { seconds } = LIMITS[LimitName.ReorderClick];
    const cache = request.scope.resolve(Modules.CACHING);
    const startedAt = Date.now();
    const answer = response.json.bind(response);
    response.json = (body: unknown) => {
        const passed = Math.floor((Date.now() - startedAt) / 1000);
        void cache
            .set({
                data: { body, status: response.statusCode },
                key,
                tags: [FIRST_ANSWER_TAG],
                ttl: Math.max(1, seconds - passed),
            })
            .catch((error: unknown) =>
                answerWithoutCounter(LimitName.ReorderClick, error),
            );
        return answer(body);
    };
}

async function giveFirstAnswer(call: LimitedCall, key: string): Promise<void> {
    const cache = call.request.scope.resolve(Modules.CACHING);
    for (let pause = 0; pause < PAUSES; pause += 1) {
        const kept = keptAnswer.safeParse(await cache.get({ key }));
        if (kept.success) {
            call.response.status(kept.data.status).json(kept.data.body);
            return;
        }
        await wait(PAUSE_IN_MS);
    }
    send(call, BUSY, { code: ProblemCode.Busy, values: {} });
}

async function isFirstClick(call: LimitedCall): Promise<boolean> {
    const name = LimitName.ReorderClick;
    const subject = await subjectOf(name, call);
    if (subject === null) {
        return answerWithoutCounter(name, 'No subject').allowed;
    }
    const key = `${name}:${keyOf(name, subject)}`;
    const { allowed } = await countAttempt(name, subject);
    if (allowed) {
        keepFirstAnswer(call, key);
    } else {
        await giveFirstAnswer(call, key);
    }
    return allowed;
}

export async function applyLimits(call: LimitedCall): Promise<boolean> {
    const names = limitsOf(call);
    if (names.includes(LimitName.ReorderClick) && !(await isFirstClick(call))) {
        return false;
    }
    for (const name of names) {
        if (name === LimitName.ReorderClick) {
            continue;
        }
        const subject = await subjectOf(name, call);
        if (
            subject === null &&
            call.rule.method === Method.Get &&
            LIMITS[name].withoutCounter === WithoutCounter.LetThrough
        ) {
            continue;
        }
        const { allowed, waitSeconds } =
            subject === null
                ? answerWithoutCounter(name, 'No subject')
                : await countCall(name, subject, call);
        if (!allowed) {
            refuse(call, name, waitSeconds);
            return false;
        }
    }
    return true;
}

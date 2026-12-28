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
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { FormKind } from '@minomarkt/shared/values/requests';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { Access, Method, ProofPlace } from '~/api/rules/types';
import type { Proof, Rule } from '~/api/rules/types';
import { emailOf } from '~/lib/email-of';
import { requireMonthRoom } from '~/workflows/messages/tell-mail-limit';

import {
    answerWithoutCounter,
    countAttempt,
    giveBackAttempt,
    isReached,
} from './count';
import type { LimitAnswer } from './count';
import { readVisitor } from './visitor';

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
const TOO_MANY = 429;

const SIGN_IN_TEXT =
    'Te veel inlogpogingen. Probeer het over een paar minuten opnieuw.';
const GENERAL_TEXT = 'Te veel aanvragen. Probeer het later opnieuw.';

const fields = z.record(z.string(), z.unknown());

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

function visitorSubject(
    name: LimitName,
    { request, rule }: LimitedCall,
): string | null {
    const visitor = readVisitor(request, rule.address, name);
    if (rule.role === Access.StaffSignIn) {
        return join(ActorKind.Staff, visitor);
    }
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

async function accountName(call: LimitedCall): Promise<string | null> {
    const { role } = call.rule;
    const kind =
        role === Access.StaffSignIn ? ActorKind.Staff : ActorKind.Customer;
    const name =
        role === Access.Customer ? await ownAddress(call) : typedAddress(call);
    return join(kind, name);
}

async function addressOfMail(call: LimitedCall): Promise<string | null> {
    const { limit, role } = call.rule;
    return role === Access.Customer && !limit?.includes(LimitName.EmailChange)
        ? ownAddress(call)
        : typedAddress(call);
}

async function subjectOf(
    name: LimitName,
    call: LimitedCall,
): Promise<string | null> {
    const { customerId, rule, staffId } = call;
    const { subject } = LIMITS[name];
    switch (subject) {
        case LimitSubject.Visitor: {
            return visitorSubject(name, call);
        }
        case LimitSubject.VisitorAndForm: {
            return join(visitorSubject(name, call), formOf(call));
        }
        case LimitSubject.VisitorAndAccount: {
            return join(visitorSubject(name, call), await accountName(call));
        }
        case LimitSubject.AccountName: {
            return accountName(call);
        }
        case LimitSubject.Email: {
            return addressOfMail(call);
        }
        case LimitSubject.VisitorAndEmail: {
            return join(visitorSubject(name, call), await addressOfMail(call));
        }
        case LimitSubject.Customer: {
            return customerId ?? null;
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

export async function applyLimits(call: LimitedCall): Promise<boolean> {
    for (const name of limitsOf(call)) {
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
            if (name === LimitName.MagicLinkIpDay) {
                await requireMonthRoom(
                    call.request.scope,
                    MessageKind.SignInLink,
                );
            }
            refuse(call, name, waitSeconds);
            return false;
        }
    }
    return true;
}

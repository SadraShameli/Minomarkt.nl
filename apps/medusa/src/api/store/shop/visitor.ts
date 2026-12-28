import type {
    AuthenticatedMedusaRequest,
    MedusaRequest,
} from '@medusajs/framework/http';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import {
    DEFAULT_LOCALE,
    type Locale,
    localeOr,
} from '@minomarkt/shared/values/locale';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import type { AskedOrder } from '~/workflows/checkout/read-order-view';

export type VisitorRequest<Body = unknown> = MedusaRequest<Body> &
    Partial<Pick<AuthenticatedMedusaRequest, 'auth_context'>>;

type SignIn = Pick<VisitorRequest, 'auth_context'>;

const Fields = z.record(z.string(), z.unknown()).catch({});
const Question = z.object({ key: z.string().catch('') });

export function fieldsOf(body: unknown): Record<string, unknown> {
    return Fields.parse(body);
}

export function customerIdOf({ auth_context }: SignIn): string | null {
    const customerId = auth_context?.actor_id ?? '';
    return customerId === '' ? null : customerId;
}

export function actorOf(request: SignIn): Actor {
    const customerId = customerIdOf(request);
    return customerId === null
        ? { kind: ActorKind.Guest }
        : { customerId, kind: ActorKind.Customer };
}

export function languageOf({ locale }: Pick<MedusaRequest, 'locale'>): Locale {
    return localeOr(locale, DEFAULT_LOCALE);
}

export function actionOf(request: VisitorRequest): Record<string, unknown> {
    return {
        ...fieldsOf(request.body),
        actor: actorOf(request),
        channel: Channel.Site,
    };
}

export function askedOrderOf(request: VisitorRequest): AskedOrder {
    return {
        customerId: customerIdOf(request),
        key: Question.parse(request.query).key || null,
        number: request.params.id ?? '',
    };
}

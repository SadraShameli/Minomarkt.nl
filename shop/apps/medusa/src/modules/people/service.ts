import type { EntityManager } from '@medusajs/framework/mikro-orm/postgresql';
import type { Context, InferTypeOf } from '@medusajs/framework/types';
import {
    generateEntityId,
    InjectTransactionManager,
    MedusaContext,
    MedusaService,
} from '@medusajs/framework/utils';
import { addMinutes } from '@minomarkt/shared/dates';
import { LINK_MINUTES } from '@minomarkt/shared/link-validity';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    LinkKind,
    type PrivacyKind,
    PrivacyState,
} from '@minomarkt/shared/values/people';

import { throwProblem } from '../../lib/problem.ts';
import { hashLinkCode, makeLinkCode } from './link-code.ts';
import { BlockedAddress } from './models/blocked-address.ts';
import { CustomerProfile } from './models/customer-profile.ts';
import { MessageRefusal } from './models/message-refusal.ts';
import { NewsletterSignup } from './models/newsletter-signup.ts';
import { OneTimeLink } from './models/one-time-link.ts';
import { PrivacyRequest } from './models/privacy-request.ts';
import { SavedDish } from './models/saved-dish.ts';
import { StockAlert } from './models/stock-alert.ts';

export interface NewLink<Kind extends LinkKind = LinkKind> {
    readonly kind: Kind;
    readonly subject: string | null;
    readonly target: string | null;
}

export interface MadeLink<End extends Date | null> {
    readonly code: string;
    readonly expiresAt: End;
    readonly id: string;
}

export interface UsedLink {
    readonly id: string;
    readonly subject: string | null;
    readonly target: string | null;
}

export interface OpenLink extends UsedLink {
    readonly kind: LinkKind;
}

export type ProfileRow = InferTypeOf<typeof CustomerProfile>;

export type ProfileChanges = Partial<
    Omit<
        ProfileRow,
        'created_at' | 'customer_id' | 'deleted_at' | 'id' | 'updated_at'
    >
>;

type EndingKind = Exclude<LinkKind, typeof LinkKind.Newsletter>;

export class PeopleService extends MedusaService({
    CustomerProfile,
    SavedDish,
    OneTimeLink,
    MessageRefusal,
    BlockedAddress,
    NewsletterSignup,
    StockAlert,
    PrivacyRequest,
}) {
    makeLink(link: NewLink<EndingKind>): Promise<MadeLink<Date>>;
    makeLink(
        link: NewLink<typeof LinkKind.Newsletter>,
    ): Promise<MadeLink<null>>;
    async makeLink({
        kind,
        subject,
        target,
    }: NewLink): Promise<MadeLink<Date | null>> {
        const code = makeLinkCode();
        const minutes = LINK_MINUTES[kind];
        const expiresAt =
            minutes === null ? null : addMinutes(new Date(), minutes);
        const { id } = await this.createOneTimeLinks({
            code_hash: hashLinkCode(kind, code),
            expires_at: expiresAt,
            kind,
            subject,
            target,
        });
        return { code, expiresAt, id };
    }

    lookAtLink({ code }: { readonly code: string }): Promise<OpenLink> {
        return this.findOpenLink(
            Object.values(LinkKind).map((kind) => hashLinkCode(kind, code)),
            {},
        );
    }

    @InjectTransactionManager()
    async useLink(
        { code, kind }: { readonly code: string; readonly kind: LinkKind },
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<UsedLink> {
        const hash = hashLinkCode(kind, code);
        if (LINK_MINUTES[kind] === null) {
            const { id, subject, target } = await this.findOpenLink(
                [hash],
                context,
            );
            return { id, subject, target };
        }
        const now = new Date();
        const taken = await context.transactionManager?.execute<UsedLink[]>(
            `update "one_time_link"
            set "used_at" = ?, "updated_at" = ?
            where "code_hash" = ? and "used_at" is null
                and "expires_at" > ? and "deleted_at" is null
            returning "id", "subject", "target"`,
            [now, now, hash, now],
        );
        if (taken?.[0]) {
            return taken[0];
        }
        await this.findOpenLink([hash], context);
        return throwProblem(ProblemCode.LinkUsed, {});
    }

    @InjectTransactionManager()
    async endLinks(
        {
            kinds,
            since,
            subjects,
        }: {
            readonly kinds: readonly LinkKind[];
            readonly since: Date | null;
            readonly subjects: readonly string[];
        },
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<string[]> {
        const now = new Date();
        const open = await this.listOneTimeLinks(
            {
                expires_at: { $gt: now },
                kind: [...kinds],
                subject: [...subjects],
                used_at: null,
                ...(since && { created_at: { $gte: since } }),
            },
            {},
            context,
        );
        const ids = open.map(({ id }) => id);
        await this.updateOneTimeLinks(
            ids.map((id) => ({ id, used_at: now })),
            context,
        );
        return ids;
    }

    @InjectTransactionManager()
    async changeProfile(
        customerId: string,
        changes: ProfileChanges,
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<ProfileRow> {
        await context.transactionManager?.execute(
            `insert into "customer_profile" ("id", "customer_id")
            values (?, ?) on conflict do nothing`,
            [generateEntityId('', 'cusprof'), customerId],
        );
        const [before] = await this.listCustomerProfiles(
            { customer_id: customerId },
            { take: 1 },
            context,
        );
        if (!before) {
            throw new Error(`Customer ${customerId} got no profile.`);
        }
        await this.updateCustomerProfiles(
            { ...changes, id: before.id },
            context,
        );
        return before;
    }

    @InjectTransactionManager()
    async takePrivacyRequest(
        {
            id,
            kind,
            until,
        }: {
            readonly id: string;
            readonly kind: PrivacyKind;
            readonly until: Date;
        },
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<boolean> {
        const now = new Date();
        const taken = await context.transactionManager?.execute<
            { id: string }[]
        >(
            `update "privacy_request"
            set "state" = ?, "attempts" = "attempts" + 1,
                "next_attempt_at" = ?, "updated_at" = ?
            where "id" = ? and "kind" = ? and "deleted_at" is null
                and ("state" in (?, ?)
                    or ("state" = ? and "next_attempt_at" <= ?))
            returning "id"`,
            [
                PrivacyState.Working,
                until,
                now,
                id,
                kind,
                PrivacyState.Confirmed,
                PrivacyState.Waiting,
                PrivacyState.Working,
                now,
            ],
        );
        return taken?.length === 1;
    }

    private async findOpenLink(
        hashes: string[],
        context: Context,
    ): Promise<OpenLink> {
        const [link] = await this.listOneTimeLinks(
            { code_hash: hashes },
            { take: 1 },
            context,
        );
        if (!link) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        if (link.used_at !== null) {
            return throwProblem(ProblemCode.LinkUsed, {});
        }
        if (link.expires_at !== null && link.expires_at <= new Date()) {
            return throwProblem(ProblemCode.LinkExpired, {});
        }
        const { id, kind, subject, target } = link;
        return { id, kind, subject, target };
    }
}

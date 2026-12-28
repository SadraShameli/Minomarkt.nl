import type { EntityManager } from '@medusajs/framework/mikro-orm/postgresql';
import type { Context } from '@medusajs/framework/types';
import {
    generateEntityId,
    InjectTransactionManager,
    MedusaContext,
    MedusaService,
} from '@medusajs/framework/utils';
import type { Channel, Role } from '@minomarkt/shared/values/people';
import type { ActionResult } from '@minomarkt/shared/values/staff-actions';

import { ActionLog } from './models/action-log';
import { Confirmation } from './models/confirmation';
import { StaffAccount } from './models/staff-account';
import { StaffMember } from './models/staff-member';

export interface NewLogRow {
    readonly action: string;
    readonly channel: Exclude<Channel, typeof Channel.Site>;
    readonly details: Readonly<Record<string, unknown>>;
    readonly key: string;
    readonly person: string | null;
    readonly result: ActionResult;
    readonly role: Role | null;
    readonly subject: string | null;
    readonly time: Date;
}

export interface NewQuestion {
    readonly action: string;
    readonly codeHash: string;
    readonly content: Readonly<Record<string, unknown>>;
    readonly expiresAt: Date;
    readonly person: string;
    readonly subject: string | null;
}

export interface TakenQuestion {
    readonly action: string;
    readonly content: unknown;
    readonly id: string;
    readonly subject: string | null;
}

export class StaffService extends MedusaService({
    StaffMember,
    StaffAccount,
    ActionLog,
    Confirmation,
}) {
    @InjectTransactionManager()
    async addLogRow(
        row: NewLogRow,
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<boolean> {
        const added = await context.transactionManager?.execute(
            `insert into "action_log" (
                "id", "key", "person", "role", "channel", "action",
                "subject", "result", "details", "time"
            ) values (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?)
            on conflict do nothing
            returning "id"`,
            [
                generateEntityId('', 'log'),
                row.key,
                row.person,
                row.role,
                row.channel,
                row.action,
                row.subject,
                row.result,
                JSON.stringify(row.details),
                row.time,
            ],
        );
        return added?.length === 1;
    }

    @InjectTransactionManager()
    async addQuestion(
        question: NewQuestion,
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<void> {
        const { action, person, subject } = question;
        const now = new Date();
        await context.transactionManager?.execute(
            'select pg_advisory_xact_lock(hashtextextended(?, 0))',
            [JSON.stringify(['confirmation', person, action, subject])],
        );
        await context.transactionManager?.execute(
            `update "confirmation"
            set "expires_at" = ?, "updated_at" = ?
            where "person" = ? and "action" = ?
                and "subject" is not distinct from ?
                and "used_at" is null and "expires_at" > ?`,
            [now, now, person, action, subject, now],
        );
        await context.transactionManager?.execute(
            `insert into "confirmation" (
                "id", "code_hash", "action", "subject",
                "content", "person", "expires_at"
            ) values (?, ?, ?, ?, ?::jsonb, ?, ?)`,
            [
                generateEntityId('', 'conf'),
                question.codeHash,
                action,
                subject,
                JSON.stringify(question.content),
                person,
                question.expiresAt,
            ],
        );
    }

    @InjectTransactionManager()
    async takeQuestion(
        {
            action,
            codeHash,
            person,
        }: {
            readonly action: string | null;
            readonly codeHash: string;
            readonly person: string;
        },
        @MedusaContext() context: Context<EntityManager> = {},
    ): Promise<TakenQuestion | null> {
        const now = new Date();
        const taken = await context.transactionManager?.execute<
            TakenQuestion[]
        >(
            `update "confirmation"
            set "used_at" = ?, "updated_at" = ?
            where "code_hash" = ? and "person" = ?
                and "action" = coalesce(?::text, "action")
                and "used_at" is null and "expires_at" > ?
                and "deleted_at" is null
            returning "id", "action", "subject", "content"`,
            [now, now, codeHash, person, action, now],
        );
        return taken?.[0] ?? null;
    }
}

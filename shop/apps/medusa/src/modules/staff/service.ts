import type { Context } from '@medusajs/framework/types';
import type { EntityManager } from '@medusajs/framework/mikro-orm/postgresql';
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
}

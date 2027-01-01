import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { dayOf, momentOf } from '@minomarkt/shared/dates';
import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState, PaymentState } from '@minomarkt/shared/values/order';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { isDaily } from '~/lib/jobs/dutch-clock';
import { readSettings } from '~/modules/system/settings/read';
import { JobHealth, readJobStatus } from '~/modules/system/status/jobs';

const ORDERS = `
    select
        (select count(*) from "order_record"
            where "placed_at" >= :today and "deleted_at" is null
        )::int as "placed",
        (select count(*) from "order_record"
            where "received_at" >= :today and "deleted_at" is null
        )::int as "received",
        (select count(*) from "order_state_change"
            where "changed_at" >= :today and "to_state" = :cancelled
                and "deleted_at" is null
        )::int as "cancelled"
`;

const PAYMENTS = `
    select
        count(*) filter (where "paid_at" >= :today)::int as "paid",
        count(*) filter (
            where "state" = :failed and "ended_at" >= :today
        )::int as "failed"
    from "mollie_payment"
    where "updated_at" >= :today and "deleted_at" is null
`;

const MESSAGES = `
    select "channel",
        count(*) filter (where "state" <> :failed)::int as "waiting",
        count(*) filter (where "state" = :failed)::int as "failed",
        coalesce(extract(epoch from now() - min("created_at") filter (
            where "state" <> :failed
                and "created_at" > coalesce("last_sent", '-infinity')
        )), 0)::float8 as "stuck"
    from "message"
    cross join lateral (
        select max("sent_at") as "last_sent" from "message" as "sent"
        where "sent"."channel" = "message"."channel"
            and "sent"."state" = :sent
    ) as "last"
    where "deleted_at" is null and (
        ("state" in (:open, :sending)
            and ("due_at" <= now() or "attempts" > 0))
        or ("state" = :failed and "due_at" >= now() - interval '1 day')
    )
    group by "channel"
`;

const OUTSIDE = `
    select "service",
        count(*) filter (where "next_attempt_at" <= now())::int as "waiting",
        coalesce(extract(epoch from now() - min("failing_since") filter (
            where "next_attempt_at" is not null
                and "failing_since" > coalesce("last_sent", '-infinity')
        )), 0)::float8 as "failing"
    from (
        select *, max("sent_at") over (partition by "service") as "last_sent"
        from "outside_copy"
        where "deleted_at" is null
    ) as "copy"
    group by "service"
`;

const Count = z.int();

const Orders = z
    .tuple([z.object({ cancelled: Count, placed: Count, received: Count })])
    .transform(([counts]) => counts);

const Payments = z
    .tuple([z.object({ failed: Count, paid: Count })])
    .transform(([counts]) => counts);

const Messages = z.array(
    z.object({
        channel: z.enum(MessageChannel),
        failed: Count,
        stuck: z.number(),
        waiting: Count,
    }),
);

const Outside = z.array(
    z.object({
        failing: z.number(),
        service: z.enum(OutsideCopyService),
        waiting: Count,
    }),
);

export interface JobFigures {
    readonly ageSeconds: number | null;
    readonly isLate: boolean;
    readonly name: string;
}

export interface ShopFigures {
    readonly jobs: readonly JobFigures[];
    readonly messages: z.infer<typeof Messages>;
    readonly orders: z.infer<typeof Orders>;
    readonly outside: z.infer<typeof Outside>;
    readonly payments: z.infer<typeof Payments>;
}

function isLate(health: JobHealth, times: string): boolean {
    return (
        health === JobHealth.Failed ||
        health === JobHealth.Late ||
        (health === JobHealth.Never && !isDaily(times))
    );
}

async function readJobFigures(
    scope: MedusaContainer,
    now: Date,
): Promise<JobFigures[]> {
    const { jobsStopped } = await readSettings(SettingGroup.Running);
    const jobs = await readJobStatus(scope, jobsStopped);
    return jobs.map(({ health, lastGoodAt, name, times }) => ({
        ageSeconds:
            lastGoodAt === null
                ? null
                : (now.getTime() - new Date(lastGoodAt).getTime()) / 1000,
        isLate: isLate(health, times),
        name,
    }));
}

export async function readShopFigures(
    scope: MedusaContainer,
): Promise<ShopFigures> {
    const now = new Date();
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const values = {
        cancelled: OrderState.Cancelled,
        failed: PaymentState.Failed,
        today: momentOf(dayOf(now), '00:00'),
    };
    const ask = async (
        query: string,
        about: Readonly<Record<string, Date | string>>,
    ): Promise<unknown> => {
        const { rows }: { rows: unknown } = await database.raw(query, about);
        return rows;
    };
    const [orders, payments, messages, outside, jobs] = await Promise.all([
        ask(ORDERS, values),
        ask(PAYMENTS, values),
        ask(MESSAGES, {
            failed: MessageState.Failed,
            open: MessageState.Open,
            sending: MessageState.Sending,
            sent: MessageState.Sent,
        }),
        ask(OUTSIDE, {}),
        readJobFigures(scope, now),
    ]);
    return {
        jobs,
        messages: Messages.parse(messages),
        orders: Orders.parse(orders),
        outside: Outside.parse(outside),
        payments: Payments.parse(payments),
    };
}

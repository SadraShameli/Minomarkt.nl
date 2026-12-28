import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ReportFileState } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { escapeLike } from '~/lib/typed-words';
import { phoneDigitsOf } from '~/workflows/customers/read/find-people';

import {
    done,
    nothingToExport,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source';

const STILL_RUNNING = [
    'compensating',
    'invoking',
    'not_started',
    'waiting_to_compensate',
];

const SHOWN_SCREENS = 'shown:%';

const Changed = z.object({ rowCount: z.number().nullable() });

function mentions(
    columns: string,
    { customerIds, emails, orderIds, phones }: PersonData,
): { readonly sql: string; readonly values: readonly string[][] } {
    return {
        sql: `(${columns} ilike any(?)
            or regexp_replace(${columns}, '[^0-9]', '', 'g') like any(?))`,
        values: [
            [...emails, ...customerIds, ...orderIds].map(
                (text) => `%${escapeLike(text)}%`,
            ),
            phones.flatMap((phone) => {
                const digits = phoneDigitsOf(phone);
                return digits === null ? [] : [`%${digits}%`];
            }),
        ],
    };
}

async function change(
    scope: MedusaContainer,
    sql: string,
    values: readonly (string | string[])[],
): Promise<number> {
    const changed: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(sql, values);
    return Changed.parse(changed).rowCount ?? 0;
}

export const traces: PersonSource = {
    erase: async (scope, person) => {
        const content = mentions('"content"::text', person);
        const run = mentions(
            `coalesce("context"::text, '') || coalesce("execution"::text, '')`,
            person,
        );
        const typed = mentions('"words"', person);
        const counts = [
            await change(
                scope,
                `update "confirmation" set "content" = '{}',
                    "expires_at" = least("expires_at", now()),
                    "updated_at" = now()
                where "content" <> '{}'
                    and ("subject" = any(?) or ${content.sql})`,
                [
                    [...person.customerIds, ...person.orderIds],
                    ...content.values,
                ],
            ),
            await change(
                scope,
                `delete from "telegram_update"
                where "handled_at" is not null and ${content.sql}`,
                content.values,
            ),
            await change(
                scope,
                `delete from "telegram_session"
                where "key" not like ? and ${content.sql}`,
                [SHOWN_SCREENS, ...content.values],
            ),
            await change(
                scope,
                `delete from "workflow_execution"
                where "state" <> all(?) and ${run.sql}`,
                [STILL_RUNNING, ...run.values],
            ),
            await change(
                scope,
                `delete from "search_word" where ${typed.sql}`,
                typed.values,
            ),
            await change(
                scope,
                'delete from "report_file" where "state" <> ?',
                [ReportFileState.Working],
            ),
        ];
        return done(counts.reduce((sum, count) => sum + count, 0));
    },
    export: nothingToExport,
    name: PersonSourceName.Traces,
    tables: [
        'confirmation',
        'report_file',
        'search_word',
        'telegram_session',
        'telegram_update',
        'workflow_execution',
    ],
};

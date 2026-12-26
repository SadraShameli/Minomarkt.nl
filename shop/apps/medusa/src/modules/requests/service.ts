import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import type { Context, DAL } from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import type { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import { databaseLockedTransaction } from '../../lib/locked-transaction.ts';
import type { SmallLock } from '../../lib/locks.ts';
import { FormRequest } from './models/form-request';
import { FormRequestEvent } from './models/form-request-event';

export interface RequestSearch {
    readonly box: RequestBox;
    readonly form: FormKind | null;
    readonly isClosed: true | null;
    readonly isRead: false | null;
    readonly phoneDigits: string | null;
    readonly since: Date | null;
    readonly words: string;
}

export interface BoxCount {
    readonly box: RequestBox;
    readonly closed: number;
    readonly form: FormKind;
    readonly total: number;
    readonly unread: number;
}

const COUNT_BOXES = `
    select "box", "form",
        count(*)::int as "total",
        (count(*) filter (where not "read"))::int as "unread",
        (count(*) filter (where "closed_at" is not null))::int as "closed"
    from "form_request"
    where "deleted_at" is null
    group by "box", "form"
`;

const WITH_WORDS = `(
    "id" = ? or "name" ilike ? or "email" ilike ?
    or exists (
        select 1 from jsonb_each_text("answers") as "answer"
        where "answer"."value" ilike ?
    )
)`;

function likeText(words: string): string {
    return `%${words.replaceAll(/[\\%_]/g, String.raw`\$&`)}%`;
}

function conditionsOf({
    box,
    form,
    isClosed,
    isRead,
    phoneDigits,
    since,
    words,
}: RequestSearch) {
    const like = likeText(words);
    const wanted: readonly (readonly [string, readonly unknown[]] | null)[] = [
        ['"deleted_at" is null', []],
        ['"box" = ?', [box]],
        form && ['"form" = ?', [form]],
        isClosed && ['"closed_at" is not null', []],
        isRead === false ? ['not "read"', []] : null,
        since && ['"created_at" >= ?', [since]],
        words === ''
            ? null
            : phoneDigits === null
              ? [WITH_WORDS, [words, like, like, like]]
              : [
                    `(${WITH_WORDS} or "phone" like ?)`,
                    [words, like, like, like, `%${phoneDigits}%`],
                ],
    ];
    const used = wanted.filter((condition) => condition !== null);
    return {
        text: used.map(([text]) => text).join(' and '),
        values: used.flatMap(([, values]) => [...values]),
    };
}

export class RequestsService extends MedusaService({
    FormRequest,
    FormRequestEvent,
}) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    underLock<Result>(
        lock: ReturnType<
            typeof SmallLock.request | typeof SmallLock.requestSender
        >,
        work: (context: Context) => Promise<Result>,
    ): Promise<Result> {
        return databaseLockedTransaction(lock, this.baseRepository_, work);
    }

    async searchRequests(
        search: RequestSearch,
        { skip, take }: { readonly skip: number; readonly take: number },
    ): Promise<{ readonly ids: readonly string[]; readonly total: number }> {
        const { text, values } = conditionsOf(search);
        return this.baseRepository_.transaction<SqlEntityManager>(
            async (manager) => {
                const [count] = await manager.execute<{ total: number }[]>(
                    `select count(*)::int as "total"
                    from "form_request" where ${text}`,
                    values,
                );
                const found = await manager.execute<{ id: string }[]>(
                    `select "id" from "form_request" where ${text}
                    order by "created_at" desc, "id" desc
                    limit ? offset ?`,
                    [...values, take, skip],
                );
                return {
                    ids: found.map(({ id }) => id),
                    total: count?.total ?? 0,
                };
            },
        );
    }

    countBoxes(): Promise<readonly BoxCount[]> {
        return this.baseRepository_.transaction<SqlEntityManager>((manager) =>
            manager.execute<BoxCount[]>(COUNT_BOXES),
        );
    }
}

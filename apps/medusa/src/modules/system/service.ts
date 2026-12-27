import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import type { Context, DAL } from '@medusajs/framework/types';
import { generateEntityId, MedusaService } from '@medusajs/framework/utils';
import {
    MessageChannel,
    type MessageResult,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import type {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { JobRun } from './models/job-run';
import { Message } from './models/message';
import { OutsideCopy } from './models/outside-copy';
import { ReportFile } from './models/report-file';
import { SearchWord } from './models/search-word';
import { Setting } from './models/setting';
import { SettingVersion } from './models/setting-version';
import {
    changedFields,
    checkContent,
    type Fields,
    filledContent,
    type KeyTexts,
} from './settings/change.ts';
import { SettingRow } from './settings/row.ts';

const WAIT_FOR_LOCK = 'select pg_advisory_xact_lock(hashtextextended(?, 0))';

const WRITE_SETTING = `
    insert into "setting" ("id", "group", "content", "encrypted_keys")
    values (?, ?, ?::jsonb, ?::jsonb)
    on conflict ("group") where "deleted_at" is null
    do update set
        "content" = excluded."content",
        "encrypted_keys" = excluded."encrypted_keys",
        "updated_at" = now()
`;

const CLAIM_JOB_RUN = `
    insert into "job_run" ("id", "job", "turn", "started_at")
    values (?, ?, ?, now())
    on conflict ("job", "turn") where "deleted_at" is null
    do update set
        "started_at" = now(),
        "finished_at" = null,
        "result" = null,
        "error" = null,
        "updated_at" = now()
    where ?::boolean
        and not "job_run"."complete"
        and (
            "job_run"."finished_at" is not null
            or ?::boolean
            or "job_run"."started_at" < now() - interval '1 hour'
        )
    returning "id"
`;

const ADD_MESSAGE = `
    insert into "message" (
        "id", "key", "kind", "channel", "place", "receiver", "subject",
        "person", "values", "about", "state", "result", "due_at", "sent_at"
    ) values (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, string_to_array(?, ','), ?, ?, ?, ?
    )
    on conflict ("key") where "deleted_at" is null do nothing
    returning "id"
`;

const REMOVE_UNSENT_MESSAGE = `
    delete from "message"
    where "id" = ? and ("state" not in (?, ?) or "channel" = ?)
`;

const ADD_OUTSIDE_COPY = `
    insert into "outside_copy" (
        "id", "service", "subject", "next_attempt_at"
    ) values (?, ?, ?, ?)
    on conflict ("service", "subject") where "deleted_at" is null do nothing
    returning "id"
`;

const TAKE_MESSAGE = `
    update "message" set
        "state" = ?,
        "attempts" = "attempts" + 1,
        "lease_until" = now() + interval '5 minutes',
        "updated_at" = now()
    where "id" = ? and "deleted_at" is null and (
        ("state" = ? and "due_at" <= now())
        or ("state" = ? and "lease_until" < now())
    )
    returning "id"
`;

const REOPEN_MESSAGE = `
    update "message" set
        "state" = ?,
        "values" = ?,
        "attempts" = 0,
        "due_at" = now(),
        "last_error" = null,
        "result" = null,
        "updated_at" = now()
    where "id" = ? and "deleted_at" is null and "state" = ?
    returning "id"
`;

const FORGET_MESSAGES = `
    update "message" set
        "receiver" = null,
        "person" = null,
        "values" = null,
        "about" = '{}',
        "lease_until" = null,
        "state" = case when "state" in (?, ?) then ? else "state" end,
        "updated_at" = now()
    where "id" in (
        select "id" from "message"
        where "created_at" < ? and (
            "receiver" is not null
            or "person" is not null
            or "values" is not null
            or "about" <> '{}'
        )
        limit ?
    )
    returning "id"
`;

const EMPTY_SENT_MESSAGES = `
    update "message"
    set "values" = null, "about" = '{}', "updated_at" = now()
    where "state" = ? and "values" is not null and "sent_at" < ?
        and "deleted_at" is null
`;

const COUNT_SEARCH_WORD = `
    insert into "search_word" ("id", "day", "words", "results")
    values (?, ?, ?, ?)
    on conflict ("day", "words") where "deleted_at" is null
    do update set
        "results" = excluded."results",
        "times" = "search_word"."times" + 1,
        "updated_at" = now()
`;

export interface SearchedWords {
    readonly day: string;
    readonly results: number;
    readonly words: string;
}

const CLAIM_OUTSIDE_COPY = `
    insert into "outside_copy" as "copy" (
        "id", "service", "subject", "lease_until"
    ) values (?, ?, ?, now() + interval '10 minutes')
    on conflict ("service", "subject") where "deleted_at" is null
    do update set
        "asked_again" = coalesce("copy"."lease_until" >= now(), false),
        "lease_until" = case
            when "copy"."lease_until" >= now() then "copy"."lease_until"
            else now() + interval '10 minutes'
        end,
        "updated_at" = now()
    returning "asked_again" as "is_busy", xmax = 0 as "is_new"
`;

const RELEASE_OUTSIDE_COPY = `
    update "outside_copy" set
        "lease_until" = case
            when "asked_again" and ?::boolean
                then now() + interval '10 minutes'
        end,
        "asked_again" = false,
        "updated_at" = now()
    where "service" = ? and "subject" = ? and "deleted_at" is null
    returning "lease_until" is not null as "goes_on"
`;

const REMOVE_EMPTY_COPY = `
    delete from "outside_copy"
    where "service" = ? and "subject" = ?
        and "lease_until" is null
        and "sent_at" is null
        and "next_attempt_at" is null
        and "error" is null
`;

export const CopyClaim = {
    Busy: 'busy',
    Known: 'known',
    New: 'new',
} as const;

export type CopyClaim = (typeof CopyClaim)[keyof typeof CopyClaim];

interface CopyName {
    readonly service: OutsideCopyService;
    readonly subject: string;
}

export interface WaitingCopies {
    readonly nextAttemptAt: Date;
    readonly service: OutsideCopyService;
    readonly subjects: readonly string[];
}

export interface NewMessage {
    readonly about: readonly string[];
    readonly channel: MessageChannel;
    readonly dueAt: Date;
    readonly key: string;
    readonly kind: string;
    readonly person: string | null;
    readonly place: string | null;
    readonly receiver: string | null;
    readonly result: MessageResult | null;
    readonly sentAt: Date | null;
    readonly state: MessageState;
    readonly subject: string;
    readonly values: string | null;
}

export interface AddedMessage extends NewMessage {
    readonly id: string;
}

const LAST_JOB_RUNS = `
    with recursive "known" as (
        (
            select "job" from "job_run" where "deleted_at" is null
            order by "job" limit 1
        )
        union all
        select (
            select "job_run"."job" from "job_run"
            where "job_run"."deleted_at" is null
                and "job_run"."job" > "known"."job"
            order by "job_run"."job" limit 1
        )
        from "known" where "known"."job" is not null
    )
    select "run".* from "known"
    cross join (values (true), (false)) as "outcome" ("complete")
    cross join lateral (
        select "job", "turn", "started_at", "finished_at", "complete",
            "result", "error"
        from "job_run"
        where "job_run"."deleted_at" is null
            and "job_run"."job" = "known"."job"
            and "job_run"."complete" = "outcome"."complete"
        order by "started_at" desc limit 1
    ) as "run"
`;

const COUNT_MESSAGES = `
    select "channel", "state", count(*)::int as "number"
    from "message"
    where "deleted_at" is null
        and "created_at" >= ? and "created_at" < ?
    group by "channel", "state"
`;

const LastJobRuns = z.array(
    z.object({
        complete: z.boolean(),
        error: z.string().nullable(),
        finished_at: z.coerce.date().nullable(),
        job: z.string(),
        result: z.record(z.string(), z.unknown()).nullable(),
        started_at: z.coerce.date(),
        turn: z.string(),
    }),
);

export type LastJobRun = z.infer<typeof LastJobRuns>[number];

const MessageCounts = z.array(
    z.object({
        channel: z.enum(MessageChannel),
        number: z.int(),
        state: z.enum(MessageState),
    }),
);

export type MessageCount = z.infer<typeof MessageCounts>[number];

export interface Period {
    readonly from: Date;
    readonly until: Date;
}

export interface JobTurn {
    readonly isAlone?: boolean;
    readonly job: string;
    readonly repeatsFailed: boolean;
    readonly turn: string;
}

export const SettingOutcome = {
    ChangedMeanwhile: 'changed_meanwhile',
    Saved: 'saved',
    Unchanged: 'unchanged',
} as const;

export type SettingOutcome =
    (typeof SettingOutcome)[keyof typeof SettingOutcome];

export interface SettingChange {
    readonly change: (stored: Fields) => Fields;
    readonly encryptedKeys?: KeyTexts;
    readonly group: SettingGroup;
    readonly person: string | null;
    readonly reason?: string | null;
    readonly version?: string | null;
}

export interface SavedSetting {
    readonly after: Fields;
    readonly before: Fields;
    readonly fields: readonly string[];
    readonly outcome: typeof SettingOutcome.Saved;
    readonly previous: SettingRow | null;
    readonly version: string;
}

export type SettingResult =
    | SavedSetting
    | {
          readonly outcome: typeof SettingOutcome.ChangedMeanwhile;
          readonly person: string | null;
          readonly time: Date | null;
      }
    | {
          readonly outcome: typeof SettingOutcome.Unchanged;
          readonly version: string | null;
      };

export class SystemService extends MedusaService({
    Setting,
    SettingVersion,
    Message,
    JobRun,
    ReportFile,
    OutsideCopy,
    SearchWord,
}) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    addMessages(messages: readonly NewMessage[]): Promise<AddedMessage[]> {
        return this.baseRepository_.transaction<SqlEntityManager>(
            async (manager) => {
                const added: AddedMessage[] = [];
                for (const message of messages) {
                    const [row] = await manager.execute<{ id: string }[]>(
                        ADD_MESSAGE,
                        [
                            generateEntityId(undefined, 'msg'),
                            message.key,
                            message.kind,
                            message.channel,
                            message.place,
                            message.receiver,
                            message.subject,
                            message.person,
                            message.values,
                            message.about.join(','),
                            message.state,
                            message.result,
                            message.dueAt,
                            message.sentAt,
                        ],
                    );
                    if (row) {
                        added.push({ ...message, id: row.id });
                    }
                }
                return added;
            },
        );
    }

    async takeMessage(id: string): Promise<boolean> {
        const taken = await this.baseRepository_.transaction<SqlEntityManager>(
            (manager) =>
                manager.execute<{ id: string }[]>(TAKE_MESSAGE, [
                    MessageState.Sending,
                    id,
                    MessageState.Open,
                    MessageState.Sending,
                ]),
        );
        return taken.length === 1;
    }

    async reopenMessage(id: string, values: string): Promise<boolean> {
        const reopened =
            await this.baseRepository_.transaction<SqlEntityManager>(
                (manager) =>
                    manager.execute<{ id: string }[]>(REOPEN_MESSAGE, [
                        MessageState.Open,
                        values,
                        id,
                        MessageState.Failed,
                    ]),
            );
        return reopened.length === 1;
    }

    async forgetOldMessages(before: Date, atOnce: number): Promise<number> {
        const forgotten =
            await this.baseRepository_.transaction<SqlEntityManager>(
                (manager) =>
                    manager.execute<{ id: string }[]>(FORGET_MESSAGES, [
                        MessageState.Open,
                        MessageState.Sending,
                        MessageState.NotNeeded,
                        before,
                        atOnce,
                    ]),
            );
        return forgotten.length;
    }

    async emptySentMessages(sentBefore: Date): Promise<void> {
        await this.baseRepository_.transaction<SqlEntityManager>((manager) =>
            manager.execute(EMPTY_SENT_MESSAGES, [
                MessageState.Sent,
                sentBefore,
            ]),
        );
    }

    async removeUnsentMessages(ids: readonly string[]): Promise<void> {
        await this.baseRepository_.transaction<SqlEntityManager>(
            async (manager) => {
                for (const id of ids) {
                    await manager.execute(REMOVE_UNSENT_MESSAGE, [
                        id,
                        MessageState.Sending,
                        MessageState.Sent,
                        MessageChannel.Dashboard,
                    ]);
                }
            },
        );
    }

    async lastJobRuns(): Promise<LastJobRun[]> {
        return LastJobRuns.parse(
            await this.baseRepository_.transaction<SqlEntityManager>(
                (manager) => manager.execute(LAST_JOB_RUNS),
            ),
        );
    }

    async countMessages({ from, until }: Period): Promise<MessageCount[]> {
        return MessageCounts.parse(
            await this.baseRepository_.transaction<SqlEntityManager>(
                (manager) => manager.execute(COUNT_MESSAGES, [from, until]),
            ),
        );
    }

    async claimOutsideCopy({ service, subject }: CopyName): Promise<CopyClaim> {
        const [row] = await this.baseRepository_.transaction<SqlEntityManager>(
            (manager) =>
                manager.execute<{ is_busy: boolean; is_new: boolean }[]>(
                    CLAIM_OUTSIDE_COPY,
                    [generateEntityId(undefined, 'outcopy'), service, subject],
                ),
        );
        if (!row || row.is_busy) {
            return CopyClaim.Busy;
        }
        return row.is_new ? CopyClaim.New : CopyClaim.Known;
    }

    releaseOutsideCopy(
        { service, subject }: CopyName,
        {
            mayGoOn,
            removesEmpty,
        }: { readonly mayGoOn: boolean; readonly removesEmpty: boolean },
    ): Promise<boolean> {
        return this.baseRepository_.transaction<SqlEntityManager>(
            async (manager) => {
                const [row] = await manager.execute<{ goes_on: boolean }[]>(
                    RELEASE_OUTSIDE_COPY,
                    [mayGoOn, service, subject],
                );
                const goesOn = row?.goes_on ?? false;
                if (removesEmpty && !goesOn) {
                    await manager.execute(REMOVE_EMPTY_COPY, [
                        service,
                        subject,
                    ]);
                }
                return goesOn;
            },
        );
    }

    addOutsideCopies({
        nextAttemptAt,
        service,
        subjects,
    }: WaitingCopies): Promise<number> {
        return this.baseRepository_.transaction<SqlEntityManager>(
            async (manager) => {
                let added = 0;
                for (const subject of subjects) {
                    const rows = await manager.execute<{ id: string }[]>(
                        ADD_OUTSIDE_COPY,
                        [
                            generateEntityId(undefined, 'outcopy'),
                            service,
                            subject,
                            nextAttemptAt,
                        ],
                    );
                    added += rows.length;
                }
                return added;
            },
        );
    }

    async countSearchWord({
        day,
        results,
        words,
    }: SearchedWords): Promise<void> {
        await this.baseRepository_.transaction<SqlEntityManager>((manager) =>
            manager.execute(COUNT_SEARCH_WORD, [
                generateEntityId(undefined, 'word'),
                day,
                words,
                results,
            ]),
        );
    }

    async claimJobRun({
        isAlone = false,
        job,
        repeatsFailed,
        turn,
    }: JobTurn): Promise<string | null> {
        const claimed =
            await this.baseRepository_.transaction<SqlEntityManager>(
                (manager) =>
                    manager.execute<{ id: string }[]>(CLAIM_JOB_RUN, [
                        generateEntityId(undefined, 'jobrun'),
                        job,
                        turn,
                        repeatsFailed,
                        isAlone,
                    ]),
            );
        return claimed[0]?.id ?? null;
    }

    changeSetting({
        change,
        encryptedKeys = {},
        group,
        person,
        reason = null,
        version,
    }: SettingChange): Promise<SettingResult> {
        return this.underSettingLock(group, async (manager, context) => {
            const newest = await this.newestSettingVersion(group, context);
            const current = newest?.id ?? null;
            if (version !== undefined && version !== current) {
                return {
                    outcome: SettingOutcome.ChangedMeanwhile,
                    person: newest?.person ?? null,
                    time: newest?.time ?? null,
                };
            }
            const previous = await this.settingRow(group, context);
            const stored = previous?.content ?? {};
            const content = checkContent(group, change(stored));
            const before = filledContent(group, stored);
            const after = filledContent(group, content);
            const fields = [
                ...changedFields(before, after),
                ...Object.keys(encryptedKeys),
            ];
            if (fields.length === 0) {
                return { outcome: SettingOutcome.Unchanged, version: current };
            }
            await this.writeSetting(manager, group, {
                content,
                encrypted_keys: {
                    ...previous?.encrypted_keys,
                    ...encryptedKeys,
                },
            });
            const saved = await this.createSettingVersions(
                { group, content, person, reason, time: new Date() },
                context,
            );
            return {
                after,
                before,
                fields,
                outcome: SettingOutcome.Saved,
                previous,
                version: saved.id,
            };
        });
    }

    undoSettingChange(
        group: SettingGroup,
        { previous, version }: Pick<SavedSetting, 'previous' | 'version'>,
    ): Promise<void> {
        return this.underSettingLock(group, async (manager, context) => {
            const newest = await this.newestSettingVersion(group, context);
            if (newest?.id !== version) {
                return;
            }
            await this.deleteSettingVersions([version], context);
            if (previous === null) {
                await this.deleteSettings({ group }, context);
                return;
            }
            await this.writeSetting(manager, group, previous);
        });
    }

    private underSettingLock<Result>(
        group: SettingGroup,
        work: (manager: SqlEntityManager, context: Context) => Promise<Result>,
    ): Promise<Result> {
        return this.baseRepository_.transaction<SqlEntityManager>(
            async (transactionManager) => {
                await transactionManager.execute(WAIT_FOR_LOCK, [
                    `settings:${group}`,
                ]);
                return work(transactionManager, { transactionManager });
            },
        );
    }

    private async newestSettingVersion(group: SettingGroup, context: Context) {
        const [newest] = await this.listSettingVersions(
            { group },
            { order: { time: 'DESC', id: 'DESC' }, take: 1 },
            context,
        );
        return newest;
    }

    private async settingRow(
        group: SettingGroup,
        context: Context,
    ): Promise<SettingRow | null> {
        const [row] = await this.listSettings({ group }, {}, context);
        return row === undefined ? null : SettingRow.parse(row);
    }

    private async writeSetting(
        manager: SqlEntityManager,
        group: SettingGroup,
        { content, encrypted_keys: keys }: SettingRow,
    ): Promise<void> {
        await manager.execute(WRITE_SETTING, [
            generateEntityId(undefined, 'set'),
            group,
            JSON.stringify(content),
            keys === null ? null : JSON.stringify(keys),
        ]);
    }
}

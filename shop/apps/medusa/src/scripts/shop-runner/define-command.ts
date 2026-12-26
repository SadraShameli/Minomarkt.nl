import type { MedusaContainer } from '@medusajs/framework/types';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { actorOf, type StaffActor } from '../../modules/staff/access/log.ts';

export type Row = Readonly<Record<string, boolean | number | string | null>>;

export type CommandAnswer =
    | { readonly lines: readonly string[] }
    | { readonly rows: readonly Row[] };

export interface CommandContext {
    readonly page: number;
    readonly person: StaffPerson | null;
    readonly scope: MedusaContainer;
}

type Work<Input> = (
    context: CommandContext,
    input: Input,
) => Promise<CommandAnswer>;

interface AnyWork {
    readonly action?: StaffAction;
    readonly summary: string;
}

interface ReadingWork<Input> extends AnyWork {
    readonly changes: false;
    readonly run: Work<Input>;
}

interface ChangingWork<Input> extends AnyWork {
    readonly changes: true;
    readonly needsConfirm?: true;
    readonly withoutPerson?: true;
    readonly run: Work<Input>;
    readonly test: Work<Input>;
}

type WorkInput<Schema extends z.ZodType> = { readonly input: Schema } & (
    | ChangingWork<z.output<Schema>>
    | ReadingWork<z.output<Schema>>
);

export type CommandWork = AnyWork & {
    readonly input: z.ZodType;
} & (ChangingWork<unknown> | ReadingWork<unknown>);

export interface Command {
    readonly summary: string;
    readonly works: Readonly<Record<string, CommandWork>>;
}

export const WITHOUT_WORD = '';

export const NoInput = z.strictObject({});

export function personFrom({ person }: CommandContext): StaffPerson {
    if (person === null) {
        throw new Error('This command was started without a person.');
    }
    return person;
}

export function actorFrom(context: CommandContext): StaffActor {
    return actorOf(personFrom(context));
}

export function defineWork<Schema extends z.ZodType>(
    work: WorkInput<Schema>,
): CommandWork {
    const { action, input, summary } = work;
    const about = { action, input, summary };
    const checked =
        (carryOut: Work<z.output<Schema>>): Work<unknown> =>
        (context, given) =>
            carryOut(context, input.parse(given));
    return work.changes
        ? {
              ...about,
              changes: true,
              needsConfirm: work.needsConfirm,
              withoutPerson: work.withoutPerson,
              run: checked(work.run),
              test: checked(work.test),
          }
        : { ...about, changes: false, run: checked(work.run) };
}

export function defineCommand(command: Command): Command {
    return command;
}

import { container } from '@medusajs/framework';
import type { MedusaContainer } from '@medusajs/framework/types';
import { problemText } from '@minomarkt/emails/lib/problem-texts';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';
import type { ArgsDef } from 'citty';
import { z } from 'zod';

import { attempt } from '~/cli/base/attempt';
import { readProblem } from '~/lib/problem';
import { holdsPersonalData } from '~/modules/staff/access/actions';
import { requireRole } from '~/modules/staff/access/require-staff';
import { findMember, toStaffPerson } from '~/modules/staff/access/staff-person';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';

export const PERSON_ARGS = {
    person: {
        description: 'Email address of the staff member who does this',
        type: 'string',
        valueHint: 'email',
    },
} satisfies ArgsDef;

export const CONFIRM_ARGS = {
    confirm: {
        description: 'Really do it; without this flag nothing changes',
        type: 'boolean',
    },
    'dry-run': {
        description: 'Only show what would happen, also with --confirm',
        type: 'boolean',
    },
} satisfies ArgsDef;

export const CHANGE_ARGS = {
    ...PERSON_ARGS,
    ...CONFIRM_ARGS,
} satisfies ArgsDef;

export const PAGE_ARGS = {
    page: { default: '1', description: 'Page of the list', type: 'string' },
} satisfies ArgsDef;

export const NoInput = z.object({});

export const Page = z.coerce.number().int().positive();

export interface StaffContext {
    readonly person: StaffPerson;
    readonly scope: MedusaContainer;
}

interface Flags {
    readonly _: readonly string[];
}

interface PersonFlags extends Flags {
    readonly person?: string;
}

interface ConfirmFlags extends Flags {
    readonly confirm?: boolean;
    readonly 'dry-run'?: boolean;
}

type Act<Context, Input> = (context: Context, input: Input) => Promise<void>;

interface Work<Context, Input> {
    readonly input: z.ZodType<Input>;
    readonly run: Act<Context, Input>;
}

interface StaffWork<Input> extends Work<StaffContext, Input> {
    readonly action: StaffAction;
}

interface Preview<Input> {
    readonly preview: Act<MedusaContainer, Input>;
}

const WORDS = 'words';

function textOf(error: unknown): string {
    const problem = readProblem(error);
    if (problem !== null) {
        return problemText(problem);
    }
    return error instanceof Error ? error.message : String(error);
}

function faultIn(names: readonly string[]): Error {
    const faults = [...new Set(names)].map((name) =>
        name === WORDS ? 'de woorden' : `--${name}`,
    );
    return new Error(`Dit ontbreekt of klopt niet: ${faults.join(', ')}.`);
}

function readInput<Input>(schema: z.ZodType<Input>, flags: Flags): Input {
    if (flags._.length > 0 && !(WORDS in flags)) {
        throw new Error(
            'Hier horen geen losse woorden. Zet elke waarde achter haar naam, zoals --order 1042.',
        );
    }
    const given: Readonly<Record<string, unknown>> = {
        ...flags,
        ...(flags._.length > 0 && { [WORDS]: flags._.join(' ') }),
    };
    const withoutValue = Object.entries(given)
        .filter(
            ([, value]) =>
                value === '' ||
                (typeof value === 'string' && value.startsWith('--')),
        )
        .map(([name]) => name);
    if (withoutValue.length > 0) {
        throw faultIn(withoutValue);
    }
    const input = schema.safeParse(given);
    if (!input.success) {
        throw faultIn(input.error.issues.map(({ path }) => path.join('.')));
    }
    return input.data;
}

async function requirePerson(
    { person: email }: PersonFlags,
    action: StaffAction,
): Promise<StaffPerson> {
    if (email === undefined) {
        throw new Error('Zeg erbij wie dit doet: --person <e-mailadres>.');
    }
    const members = await container
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ on: true, removed_at: null });
    const wanted = email.toLowerCase();
    const found = members.find((one) => one.email.toLowerCase() === wanted);
    const member = found && (await findMember(container, { id: found.id }));
    if (!member) {
        throw new Error('Deze medewerker bestaat niet of staat uit.');
    }
    const person = toStaffPerson(member, false);
    return requireRole(container, person, action, Channel.System);
}

function requireConfirm({ confirm }: ConfirmFlags): void {
    if (confirm !== true) {
        throw new Error(
            'Er is niets gedaan. Kijk eerst met --dry-run wat er gebeurt en zet daarna --confirm erachter.',
        );
    }
}

export function show<Input>(
    flags: Flags,
    { input, run }: Work<MedusaContainer, Input>,
): Promise<void> {
    return attempt(() => run(container, readInput(input, flags)), textOf);
}

export function showPersonal<Input>(
    flags: PersonFlags,
    { action, input, run }: StaffWork<Input>,
): Promise<void> {
    return attempt(async () => {
        const given = readInput(input, flags);
        const person = await requirePerson(flags, action);
        await run({ person, scope: container }, given);
    }, textOf);
}

export function change<Input>(
    flags: ConfirmFlags & PersonFlags,
    { action, input, preview, run }: Preview<Input> & StaffWork<Input>,
): Promise<void> {
    return attempt(async () => {
        const given = readInput(input, flags);
        if (flags['dry-run'] === true) {
            if (flags.person !== undefined || holdsPersonalData(action)) {
                await requirePerson(flags, action);
            }
            await preview(container, given);
            return;
        }
        const person = await requirePerson(flags, action);
        requireConfirm(flags);
        await run({ person, scope: container }, given);
    }, textOf);
}

export function changeWithoutPerson<Input>(
    flags: ConfirmFlags,
    { input, preview, run }: Preview<Input> & Work<MedusaContainer, Input>,
): Promise<void> {
    return attempt(async () => {
        const given = readInput(input, flags);
        if (flags['dry-run'] === true) {
            await preview(container, given);
            return;
        }
        requireConfirm(flags);
        await run(container, given);
    }, textOf);
}

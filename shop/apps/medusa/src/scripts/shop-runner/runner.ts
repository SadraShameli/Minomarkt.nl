import { join } from 'node:path';

import type { MedusaContainer } from '@medusajs/framework/types';
import { problemText } from '@minomarkt/emails/lib/problem-texts';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { loadNamedFiles } from '../../lib/load-folder.ts';
import { readProblem } from '../../lib/problem.ts';
import {
    Confirm,
    STAFF_ACTIONS,
} from '../../modules/staff/access/actions.ts';
import { requireRole } from '../../modules/staff/access/require-staff.ts';
import {
    findMember,
    toStaffPerson,
} from '../../modules/staff/access/staff-person.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import {
    type Command,
    type CommandAnswer,
    type CommandWork,
    WITHOUT_WORD,
} from './define-command.ts';
import { Format, printAnswer } from './print-table.ts';

const COMMANDS_FOLDER = join(__dirname, '../shop');

const Word = {
    Confirm: 'confirm',
    Test: 'test',
} as const;

const WORDS_OF_WORK = [2, 1] as const;

const PAIR = /^([A-Za-z]\w*)=(.*)$/s;

const Choices = z.object({
    format: z.enum(Format).default(Format.Table),
    page: z.coerce.number().int().positive().default(1),
    person: z.email().optional(),
});

type Choices = z.infer<typeof Choices>;

interface Asked {
    readonly input: Readonly<Record<string, unknown>>;
    readonly isConfirmed: boolean;
    readonly isTest: boolean;
    readonly choices: Choices;
}

type Commands = ReadonlyMap<string, Command>;

function refuse(text: string): never {
    throw new Error(text);
}

function isCommand(value: unknown): value is Command {
    return typeof value === 'object' && value !== null && 'works' in value;
}

function requireTests(name: string, { works }: Command): void {
    for (const [word, work] of Object.entries(works)) {
        if (work.changes && typeof work.test !== 'function') {
            refuse(
                `De opdracht "${`${name} ${word}`.trim()}" verandert iets, maar heeft geen test. Er is niets gestart.`,
            );
        }
    }
}

async function loadCommands(): Promise<Commands> {
    const commands = new Map<string, Command>();
    for (const { name, value } of await loadNamedFiles(COMMANDS_FOLDER)) {
        if (!isCommand(value)) {
            refuse(`Het bestand ${name} bevat geen opdracht.`);
        }
        requireTests(name, value);
        commands.set(name, value);
    }
    return commands;
}

function helpFor(commands: Commands): CommandAnswer {
    return {
        rows: [...commands].flatMap(([name, { works }]) =>
            Object.entries(works).map(([word, { changes, summary }]) => ({
                opdracht: `${name} ${word}`.trim(),
                verandert: changes,
                uitleg: summary,
            })),
        ),
    };
}

function findWork(
    commands: Commands,
    [name = '', ...words]: readonly string[],
): { readonly rest: readonly string[]; readonly work: CommandWork } {
    const command = commands.get(name);
    if (command === undefined) {
        return refuse(
            `De opdracht "${name}" bestaat niet. Kies uit: ${[...commands.keys()].join(', ')}.`,
        );
    }
    for (const length of WORDS_OF_WORK) {
        const word = words.slice(0, length).join(' ');
        const work =
            word !== WITHOUT_WORD && Object.hasOwn(command.works, word)
                ? command.works[word]
                : undefined;
        if (work) {
            return { rest: words.slice(length), work };
        }
    }
    const work = command.works[WITHOUT_WORD];
    return work
        ? { rest: words, work }
        : refuse(
              `Zeg erbij wat "${name}" moet doen: ${Object.keys(command.works).join(', ')}.`,
          );
}

function readChoices(pairs: Readonly<Record<string, string>>): Choices {
    const choices = Choices.safeParse(pairs);
    return choices.success
        ? choices.data
        : refuse(
              `Dit klopt niet: ${choices.error.issues.map(({ path }) => path.join('.')).join(', ')}.`,
          );
}

function readWords(words: readonly string[]): Asked {
    const pairs = new Map<string, string>();
    const loose: string[] = [];
    for (const word of words) {
        const [, name, value] = PAIR.exec(word) ?? [];
        if (name === undefined || value === undefined) {
            loose.push(word);
        } else if (pairs.has(name)) {
            refuse(`"${name}=" staat er twee keer.`);
        } else {
            pairs.set(name, value);
        }
    }
    const { format, page, person, ...input } = Object.fromEntries(pairs);
    const own = loose.filter(
        (word) => word !== Word.Test && word !== Word.Confirm,
    );
    return {
        choices: readChoices({
            ...(format !== undefined && { format }),
            ...(page !== undefined && { page }),
            ...(person !== undefined && { person }),
        }),
        input: { ...input, ...(own.length > 0 && { words: own }) },
        isConfirmed: loose.includes(Word.Confirm),
        isTest: loose.includes(Word.Test),
    };
}

function readInput({ input: schema }: CommandWork, given: Asked['input']) {
    const input = schema.safeParse(given);
    if (input.success) {
        return;
    }
    const faults = input.error.issues.flatMap((issue) =>
        issue.code === 'unrecognized_keys'
            ? issue.keys.map((key) =>
                  key === 'words'
                      ? [given.words].flat().join(' ')
                      : `${key}=`,
              )
            : [`${issue.path.join('.')}=`],
    );
    refuse(`Dit ontbreekt, klopt niet of is onbekend: ${faults.join(', ')}`);
}

async function findPerson(
    scope: MedusaContainer,
    email: string,
): Promise<StaffPerson> {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ on: true, removed_at: null });
    const wanted = email.toLowerCase();
    const found = members.find((one) => one.email.toLowerCase() === wanted);
    const member = found && (await findMember(scope, { id: found.id }));
    return member
        ? toStaffPerson(member, false)
        : refuse('Deze medewerker bestaat niet of staat uit.');
}

function needsPerson(work: CommandWork, isTest: boolean): boolean {
    const isPersonal =
        work.action !== undefined && STAFF_ACTIONS[work.action].personalData;
    return (
        isPersonal || (work.changes && !work.withoutPerson && !isTest)
    );
}

async function readPerson(
    scope: MedusaContainer,
    work: CommandWork,
    { choices: { person: email }, isTest }: Asked,
): Promise<StaffPerson | null> {
    const { action } = work;
    if (email === undefined) {
        return needsPerson(work, isTest)
            ? refuse('Zeg erbij wie dit doet: person=<e-mailadres>.')
            : null;
    }
    const person = await findPerson(scope, email);
    return action === undefined
        ? person
        : requireRole(scope, person, action, Channel.System);
}

function needsConfirm(work: CommandWork): boolean {
    return (
        work.changes &&
        (work.needsConfirm === true ||
            (work.action !== undefined &&
                STAFF_ACTIONS[work.action].confirm !== Confirm.Never))
    );
}

async function carryOut(
    scope: MedusaContainer,
    work: CommandWork,
    asked: Asked,
): Promise<string> {
    readInput(work, asked.input);
    const { format, page } = asked.choices;
    const context = {
        page,
        person: await readPerson(scope, work, asked),
        scope,
    };
    if (!work.changes) {
        return printAnswer(await work.run(context, asked.input), format);
    }
    if (asked.isTest) {
        return printAnswer(await work.test(context, asked.input), format);
    }
    if (needsConfirm(work) && !asked.isConfirmed) {
        refuse(
            'Er is niets gedaan. Kijk eerst met "test" wat er gebeurt en zet daarna "confirm" erachter.',
        );
    }
    return printAnswer(await work.run(context, asked.input), format);
}

export async function runCommand(
    scope: MedusaContainer,
    args: readonly string[],
): Promise<string> {
    const commands = await loadCommands();
    if (args.length === 0) {
        return printAnswer(helpFor(commands), Format.Table);
    }
    const { rest, work } = findWork(commands, args);
    try {
        return await carryOut(scope, work, readWords(rest));
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        return refuse(problemText(problem));
    }
}

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { NamedFile } from '../../../src/lib/load-folder.ts';
import { throwProblem } from '../../../src/lib/problem.ts';
import {
    defineCommand,
    defineWork,
    NoInput,
    WITHOUT_WORD,
} from '../../../src/scripts/shop-runner/define-command.ts';
import { runCommand } from '../../../src/scripts/shop-runner/runner.ts';

const { findMember, loadNamedFiles, writeRefused } = vi.hoisted(() => ({
    findMember: vi.fn(),
    loadNamedFiles: vi.fn<() => Promise<NamedFile[]>>(),
    writeRefused: vi.fn(),
}));

vi.mock('../../../src/lib/load-folder.ts', () => ({ loadNamedFiles }));
vi.mock('../../../src/modules/staff/access/log.ts', () => ({
    actorOf: (person: object) => person,
    writeRefused,
}));
vi.mock('../../../src/modules/staff/access/staff-person.ts', () => ({
    findMember,
    toStaffPerson: (member: object) => member,
}));

const PEOPLE = [
    { email: 'Owner@example.test', id: 'staff_owner', role: Role.Owner },
    { email: 'staff@example.test', id: 'staff_staff', role: Role.Staff },
];
const OWNER = 'person=owner@example.test';

const scope = {
    resolve: () => ({ listStaffMembers: async () => PEOPLE }),
} as unknown as MedusaContainer;

const change = vi.fn(async () => ({ lines: ['gedaan'] }));
const show = vi.fn(async () => ({ lines: ['zou dit doen'] }));

const points = defineCommand({
    summary: 'Punten',
    works: {
        correct: defineWork({
            action: StaffAction.PointsCorrect,
            changes: true,
            input: z.strictObject({ points: z.coerce.number().int() }),
            run: change,
            summary: 'Boekt punten',
            test: show,
        }),
        figures: defineWork({
            changes: false,
            input: NoInput,
            run: async ({ page }) => ({
                rows: [
                    { naam: 'Verdiend', punten: 120, pagina: page },
                    { naam: '=som', punten: null, pagina: page },
                ],
            }),
            summary: 'Toont punten',
        }),
    },
});

const customers = defineCommand({
    summary: 'Klanten',
    works: {
        [WITHOUT_WORD]: defineWork({
            action: StaffAction.PersonView,
            changes: false,
            input: z.strictObject({ words: z.array(z.string()) }),
            run: async (_context, { words }) => ({ lines: words }),
            summary: 'Zoekt klanten',
        }),
    },
});

function run(...args: string[]): Promise<string> {
    return runCommand(scope, args);
}

beforeEach(() => {
    vi.clearAllMocks();
    findMember.mockImplementation(async (_scope, { id }: { id: string }) =>
        PEOPLE.find((person) => person.id === id),
    );
    loadNamedFiles.mockResolvedValue([
        { name: 'customers', value: customers },
        { name: 'points', value: points },
    ]);
});

describe('finding a command', () => {
    it('lists all of them without a word', async () => {
        const help = await run();
        expect(help).toContain('points correct');
        expect(help).toContain('Zoekt klanten');
    });

    it.each([
        ['invented', 'points'],
        ['points', 'correct, figures'],
        ['points invented', 'correct, figures'],
    ])('names what is possible instead of "%s"', async (words, choices) => {
        await expect(run(...words.split(' '))).rejects.toThrow(choices);
    });

    it.each([
        ['points figures invented', 'invented'],
        ['points figures color=red', 'color='],
        ['points figures page=0', 'page'],
        ['points figures page=1 page=2', 'twee keer'],
        ['points figures format=pdf', 'format'],
    ])('refuses an unknown word: %s', async (words, fault) => {
        await expect(run(...words.split(' '))).rejects.toThrow(fault);
    });

    it('passes free words on', async () => {
        expect(await run('customers', 'anna', 'jansen', OWNER)).toBe(
            'anna\njansen',
        );
    });
});

describe('a command that changes something', () => {
    const correct = ['points', 'correct', 'points=50'];

    it('only shows it with test', async () => {
        expect(await run(...correct, OWNER, 'test', 'confirm')).toBe(
            'zou dit doen',
        );
        expect(change).not.toHaveBeenCalled();
    });

    it('does nothing without confirm', async () => {
        await expect(run(...correct, OWNER)).rejects.toThrow('confirm');
        expect(change).not.toHaveBeenCalled();
    });

    it('does it with person and confirm', async () => {
        expect(await run(...correct, OWNER, 'confirm')).toBe('gedaan');
        expect(change).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                person: expect.objectContaining({ id: 'staff_owner' }),
            }),
            { points: 50 },
        );
    });

    it.each([
        ['nobody', [], 'person='],
        ['a stranger', ['person=other@example.test'], 'bestaat niet'],
        ['no address', ['person=anna'], 'person'],
    ])('refuses %s', async (_name, who, fault) => {
        await expect(run(...correct, 'confirm', ...who)).rejects.toThrow(
            fault,
        );
        expect(change).not.toHaveBeenCalled();
    });

    it('refuses who was switched off', async () => {
        findMember.mockResolvedValue(null);
        await expect(run(...correct, OWNER, 'confirm')).rejects.toThrow(
            'bestaat niet of staat uit',
        );
    });

    it('refuses a role that is too low and writes that down', async () => {
        await expect(
            run(...correct, 'person=staff@example.test', 'confirm'),
        ).rejects.toThrow();
        expect(change).not.toHaveBeenCalled();
        expect(writeRefused).toHaveBeenCalledOnce();
    });

    it('says a refusal of the shop in words', async () => {
        change.mockImplementationOnce(async () =>
            throwProblem(ProblemCode.Busy, {}),
        );
        await expect(run(...correct, OWNER, 'confirm')).rejects.toThrow(
            'Iemand anders is hier net mee bezig',
        );
    });
});

describe('a command for before there is staff', () => {
    it('needs confirm, but no person', async () => {
        loadNamedFiles.mockResolvedValue([
            {
                name: 'staff',
                value: defineCommand({
                    summary: 'Medewerkers',
                    works: {
                        owner: defineWork({
                            changes: true,
                            input: NoInput,
                            needsConfirm: true,
                            run: change,
                            summary: 'Maakt de eerste eigenaar',
                            test: show,
                            withoutPerson: true,
                        }),
                    },
                }),
            },
        ]);
        await expect(run('staff', 'owner')).rejects.toThrow('confirm');
        expect(await run('staff', 'owner', 'confirm')).toBe('gedaan');
    });
});

describe('a work with two words', () => {
    it('wins from the work with only the first word', async () => {
        const template = defineWork({
            changes: false,
            input: NoInput,
            run: async () => ({ lines: ['één woord'] }),
            summary: '',
        });
        const both = defineWork({
            changes: false,
            input: NoInput,
            run: async () => ({ lines: ['twee woorden'] }),
            summary: '',
        });
        loadNamedFiles.mockResolvedValue([
            {
                name: 'newsletter',
                value: defineCommand({
                    summary: 'Nieuwsbrief',
                    works: { template, 'template export': both },
                }),
            },
        ]);
        expect(await run('newsletter', 'template')).toBe('één woord');
        expect(await run('newsletter', 'template', 'export')).toBe(
            'twee woorden',
        );
        await expect(run('newsletter', 'template', 'other')).rejects.toThrow(
            'other',
        );
    });
});

describe('a command file that is not right', () => {
    it('without a test for its change stops the runner', async () => {
        const { correct } = points.works;
        loadNamedFiles.mockResolvedValue([
            { name: 'customers', value: customers },
            {
                name: 'points',
                value: {
                    summary: '',
                    works: { correct: { ...correct, test: undefined } },
                },
            },
        ]);
        await expect(run('customers', 'anna', OWNER)).rejects.toThrow(
            '"points correct" verandert iets, maar heeft geen test',
        );
    });

    it('without a command stops the runner', async () => {
        loadNamedFiles.mockResolvedValue([{ name: 'empty', value: null }]);
        await expect(run()).rejects.toThrow('empty');
    });
});

describe('a list', () => {
    it('is a table by itself', async () => {
        expect(await run('points', 'figures', 'page=2')).toBe(
            [
                'naam      punten  pagina',
                'Verdiend  120     2',
                '=som      -       2',
            ].join('\n'),
        );
    });

    it('can be JSON', async () => {
        const text = await run('points', 'figures', 'format=json');
        expect(JSON.parse(text)).toHaveLength(2);
    });

    it('can be CSV, without a formula for a spreadsheet', async () => {
        const text = await run('points', 'figures', 'format=csv');
        expect(text.split('\n')[0]).toBe('naam,punten,pagina');
        expect(text).not.toContain('=som');
    });
});

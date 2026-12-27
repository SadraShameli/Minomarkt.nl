import { z } from 'zod';

import { findSilent } from './counted.ts';
import { Machine } from './machines.ts';
import { PARTS, type Step } from './parts.ts';

export const resultSchema = z.object({
    commit: z.string(),
    id: z.string(),
    isGood: z.boolean(),
    lastLines: z.string().default(''),
    log: z.string().optional(),
    machine: z.enum(Machine).optional(),
    minutes: z.number().optional(),
    note: z.string().optional(),
    ran: z.record(z.string(), z.number()).optional(),
    round: z.string(),
});

export type Result = z.infer<typeof resultSchema>;

export interface Round {
    readonly commit: string;
    readonly missing: readonly string[];
    readonly results: readonly Result[];
    readonly steps: readonly Step[];
}

export function joinResults(found: readonly Result[]): readonly Result[] {
    return [...Map.groupBy(found, ({ id }) => id).values()].flatMap(
        (results) => {
            const [first] = results;
            const wrong = results.filter(({ isGood }) => !isGood);
            if (first === undefined) {
                return [];
            }
            return [
                {
                    ...first,
                    ...wrong[0],
                    lastLines: wrong
                        .map(
                            ({ lastLines, machine }) =>
                                `Op de ${machine ?? 'computer'}:\n${lastLines}`,
                        )
                        .join('\n'),
                    minutes: Math.max(
                        ...results.map(({ minutes = 0 }) => minutes),
                    ),
                },
            ];
        },
    );
}

const State = {
    Good: 'Goed',
    Wrong: 'Fout',
    Open: 'Nog open',
} as const;

type State = (typeof State)[keyof typeof State];

const SHOWN_COMMIT = 8;
const WHOLE_ROUND = '`bun run final-round`';
const ONLY_FAILED = '`bun run final-round --failed`';
const NOT_STARTED = 'Nog niet gedraaid.';

function resultOf({ id }: Step, { results }: Round): Result | undefined {
    return results.find((result) => result.id === id);
}

function stateOf(step: Step, round: Round): State {
    const result = resultOf(step, round);
    if (result === undefined) {
        return State.Open;
    }
    return result.isGood ? State.Good : State.Wrong;
}

function stateOfPart(part: number, round: Round): State {
    const states = round.steps
        .filter((step) => step.part === part)
        .map((step) => stateOf(step, round));
    if (states.includes(State.Wrong)) {
        return State.Wrong;
    }
    return states.every((state) => state === State.Good)
        ? State.Good
        : State.Open;
}

function minutesOf(part: number, round: Round): string {
    const minutes = round.steps
        .filter((step) => step.part === part)
        .flatMap((step) => resultOf(step, round)?.minutes ?? []);
    return minutes.length === 0
        ? ''
        : String(minutes.reduce((sum, one) => sum + one, 0));
}

function stepsIn(state: State, round: Round): readonly Step[] {
    return round.steps.filter((step) => stateOf(step, round) === state);
}

function isCounted(round: Round): boolean {
    return round.steps
        .filter(({ counter }) => counter !== undefined)
        .every((step) => resultOf(step, round) !== undefined);
}

function missingIn(round: Round): readonly string[] {
    const silent = isCounted(round)
        ? findSilent(
              round.results.flatMap(({ ran }) =>
                  ran === undefined ? [] : [ran],
              ),
          )
        : [];
    return [
        ...round.missing,
        ...silent.map(
            (file) => `In geen enkele stap draaide een test uit ${file}`,
        ),
    ];
}

function isGreen(round: Round): boolean {
    return (
        missingIn(round).length === 0 &&
        stepsIn(State.Good, round).length === round.steps.length
    );
}

export function isInOneGo(round: Round): boolean {
    const measured = round.results.filter(({ note }) => note === undefined);
    return (
        isGreen(round) &&
        round.results.every(({ commit }) => commit === round.commit) &&
        new Set(measured.map((result) => result.round)).size === 1
    );
}

function headline(round: Round): string {
    if (isInOneGo(round)) {
        return 'Alles is goed, in één keer.';
    }
    if (isGreen(round)) {
        return `Alles is goed, maar niet in één keer. Draai de hele ronde nog één keer: ${WHOLE_ROUND}.`;
    }
    const wrong = stepsIn(State.Wrong, round).length;
    const open = stepsIn(State.Open, round).length;
    return `De winkel mag nog niet live. Fout: ${wrong}. Nog open: ${open}. Zonder test: ${missingIn(round).length}.`;
}

function section(title: string, lines: readonly string[]): readonly string[] {
    return lines.length === 0 ? [] : [`## ${title}`, lines.join('\n')];
}

function tellWrong(step: Step, round: Round): string {
    const result = resultOf(step, round);
    const lines = (result?.lastLines ?? '')
        .split('\n')
        .map((line) => `      ${line}`.trimEnd());
    return [
        `- **${step.part}. ${step.name}**${result?.machine ? ` (${result.machine})` : ''}`,
        '',
        ...lines,
        '',
        ...(result?.log ? [`  Alles staat in \`${result.log}\`.`] : []),
        ...(step.byHand ? [`  ${step.byHand} ${howToNote(step)}`] : []),
    ].join('\n');
}

function howToNote({ id }: Step): string {
    return `Klaar? \`bun run final-round --done ${id} "wat je zag"\``;
}

function tellOpen(step: Step): string {
    return `- **${step.part}. ${step.name}**: ${todoFor(step)}`;
}

function todoFor(step: Step): string {
    return step.command === undefined
        ? `${step.byHand ?? ''} ${howToNote(step)}`
        : NOT_STARTED;
}

export function writeReport(round: Round): string {
    const wrong = stepsIn(State.Wrong, round);
    const notes = round.steps.flatMap((step) => {
        const note = resultOf(step, round)?.note;
        return note === undefined
            ? []
            : [`- **${step.part}. ${step.name}**: ${note}`];
    });
    return [
        '# De eindronde',
        headline(round),
        `Versie: ${round.commit.slice(0, SHOWN_COMMIT)}`,
        [
            '| # | Onderdeel | Uitslag | Minuten |',
            '| --- | --- | --- | --- |',
            ...[...PARTS].map(
                ([part, name]) =>
                    `| ${part} | ${name} | ${stateOfPart(part, round)} | ${minutesOf(part, round)} |`,
            ),
        ].join('\n'),
        ...section(
            'Fout',
            wrong.map((step) => tellWrong(step, round)),
        ),
        ...section(
            'Zonder test',
            missingIn(round).map((line) => `- ${line}`),
        ),
        ...section('Nog open', stepsIn(State.Open, round).map(tellOpen)),
        ...section('Met de hand nagekeken', notes),
        ...(wrong.length > 0
            ? [`Opgelost? Draai alleen de foute delen opnieuw: ${ONLY_FAILED}.`]
            : []),
        '',
    ].join('\n\n');
}

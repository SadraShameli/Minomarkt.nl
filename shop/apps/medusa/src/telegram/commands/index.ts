import { join } from 'node:path';

import type {
    ActionCode,
    ScreenCode,
} from '@minomarkt/emails/chat/buttons';
import type { Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { loadFolder } from '../../lib/load-folder.ts';
import { hasRole } from '../../modules/staff/access/require-staff.ts';
import { type CommandName, COMMANDS } from '../command-list.ts';
import type { Form } from '../forms/base.ts';
import type {
    ActionHandler,
    Command,
    ScreenHandler,
    TelegramPart,
} from '../part.ts';

const FOLDERS = [__dirname, join(__dirname, '../screens')];
const OPENS_THE_MENU = 'start';
const MOST_WRONG_LETTERS = 2;

const LoadedPart = z.custom<TelegramPart>(
    (value) => typeof value === 'object' && value !== null,
);

export type CommandAbout = (typeof COMMANDS)[number];

export interface FoundCommand {
    readonly about: CommandAbout;
    readonly oldName: string | null;
}

export interface Parts {
    readonly actions: ReadonlyMap<ActionCode, ActionHandler>;
    readonly commands: ReadonlyMap<CommandName, Command>;
    readonly forms: readonly Form[];
    readonly screens: ReadonlyMap<ScreenCode, ScreenHandler>;
}

function oldNamesOf(about: CommandAbout): readonly string[] {
    return 'oldNames' in about ? about.oldNames : [];
}

export function findCommand(typed: string): FoundCommand | null {
    const name = typed === OPENS_THE_MENU ? 'menu' : typed;
    const about = COMMANDS.find(
        (command) =>
            command.name === name || oldNamesOf(command).includes(name),
    );
    return about
        ? { about, oldName: about.name === name ? null : name }
        : null;
}

function wrongLetters(one: string, other: string): number {
    let row = Array.from({ length: other.length + 1 }, (_, place) => place);
    for (const [place, letter] of [...one].entries()) {
        const next = [place + 1];
        for (const [column, wanted] of [...other].entries()) {
            next.push(
                Math.min(
                    (next[column] ?? 0) + 1,
                    (row[column + 1] ?? 0) + 1,
                    (row[column] ?? 0) + (letter === wanted ? 0 : 1),
                ),
            );
        }
        row = next;
    }
    return row.at(-1) ?? 0;
}

export function nearestCommand(
    typed: string,
    role: Role,
): CommandAbout | null {
    const [nearest] = COMMANDS.filter((command) =>
        hasRole({ role }, command.role),
    )
        .map((about) => ({
            about,
            distance: Math.min(
                ...[about.name, ...oldNamesOf(about)].map((name) =>
                    wrongLetters(typed, name),
                ),
            ),
        }))
        .filter(({ distance }) => distance <= MOST_WRONG_LETTERS)
        .toSorted((one, other) => one.distance - other.distance);
    return nearest?.about ?? null;
}

function mapOnce<Key, Item>(
    items: readonly Item[],
    keyOf: (item: Item) => Key,
): ReadonlyMap<Key, Item> {
    const map = new Map(items.map((item) => [keyOf(item), item]));
    if (map.size !== items.length) {
        throw new Error('Two parts of the bot answer to the same code');
    }
    return map;
}

export function joinParts(parts: readonly TelegramPart[]): Parts {
    return {
        actions: mapOnce(
            parts.flatMap(({ actions = [] }) => actions),
            ({ code }) => code,
        ),
        commands: mapOnce(
            parts.flatMap(({ command }) => (command ? [command] : [])),
            ({ name }) => name,
        ),
        forms: parts.flatMap(({ forms = [] }) => forms),
        screens: mapOnce(
            parts.flatMap(({ screens = [] }) => screens),
            ({ code }) => code,
        ),
    };
}

export async function readParts(): Promise<Parts> {
    const loaded: unknown[] = [];
    for (const folder of FOLDERS) {
        loaded.push(...(await loadFolder(folder)));
    }
    return joinParts(
        loaded
            .filter((part) => part !== undefined)
            .map((part) => LoadedPart.parse(part)),
    );
}

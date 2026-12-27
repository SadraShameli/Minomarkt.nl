import path from 'node:path';

import type { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import type { Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

import { loadFolder } from '~/lib/load-folder';
import { hasRole } from '~/modules/staff/access/require-staff';
import { type CommandName, COMMANDS } from '~/telegram/command-list';
import type { Form } from '~/telegram/forms/base';
import type {
    ActionHandler,
    Command,
    ScreenHandler,
    TelegramPart,
} from '~/telegram/part';

const FOLDERS = [__dirname, path.join(__dirname, '../screens')];
const OPENS_THE_MENU = 'start';
const MOST_WRONG_LETTERS = 2;

const LoadedPart = z.custom<TelegramPart>(
    (value) => typeof value === 'object' && value !== null,
);

export type CommandAbout = (typeof COMMANDS)[number];

export interface Parts {
    readonly actions: ReadonlyMap<ActionCode, ActionHandler>;
    readonly commands: ReadonlyMap<CommandName, Command>;
    readonly forms: readonly Form[];
    readonly screens: ReadonlyMap<ScreenCode, ScreenHandler>;
}

export function findCommand(typed: string): CommandAbout | null {
    const name = typed === OPENS_THE_MENU ? 'menu' : typed;
    return COMMANDS.find((command) => command.name === name) ?? null;
}

function wrongLetters(one: string, other: string): number {
    let row = Array.from({ length: other.length + 1 }, (_, place) => place);
    for (const [place, letter] of Array.from(one).entries()) {
        const next = [place + 1];
        for (const [column, wanted] of Array.from(other).entries()) {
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

export function nearestCommand(typed: string, role: Role): CommandAbout | null {
    const [nearest] = COMMANDS.filter((command) =>
        hasRole({ role }, command.role),
    )
        .map((about) => ({
            about,
            distance: wrongLetters(typed, about.name),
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
    const loaded = await Promise.all(
        FOLDERS.map((folder) => loadFolder(folder)),
    );
    return joinParts(
        loaded
            .flat()
            .flatMap((part) => part ?? [])
            .map((part) => LoadedPart.parse(part)),
    );
}

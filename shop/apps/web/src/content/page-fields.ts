import type { Condition, Field, TextField } from 'payload';
import * as z from 'zod';

import { markEditedPage } from './hooks/edited-page';
import { type BlockRules, EditedPage, rulesOf } from './page-field-rules';

export const EDITED_PAGE_FIELD = 'editedPage';

const Marked = z.object({ [EDITED_PAGE_FIELD]: z.enum(EditedPage) });
const MarkedPage = z.object({ blocks: z.array(z.unknown()) });

type Notes = Partial<Record<EditedPage, string>>;

function readMark(block: unknown): EditedPage | null {
    const marked = Marked.safeParse(block);
    return marked.success ? marked.data[EDITED_PAGE_FIELD] : null;
}

export function readEditedPage(
    page: unknown,
    block?: unknown,
): EditedPage | null {
    const own = readMark(block);
    if (own !== null) {
        return own;
    }
    const marked = MarkedPage.safeParse(page);
    const other =
        (marked.success ? marked.data.blocks : [])
            .map(readMark)
            .find((mark) => mark !== null) ?? null;
    return other === EditedPage.HomeShopPart ? EditedPage.Home : other;
}

function isHidden(
    { hidden, onlyOn }: BlockRules,
    path: string,
    page: EditedPage | null,
): boolean {
    if (page === null) {
        return false;
    }
    const pages = onlyOn?.[path];
    return (
        hidden?.[page]?.includes(path) === true ||
        (pages !== undefined && !pages.includes(page))
    );
}

function notesOf({ notes = {} }: BlockRules, path: string): Notes {
    const found: Notes = {};
    for (const page of Object.values(EditedPage)) {
        const note = notes[page]?.[path];
        if (note !== undefined) {
            found[page] = note;
        }
    }
    return found;
}

function pathsOf({ hidden = {}, notes = {}, onlyOn = {} }: BlockRules) {
    return new Set([
        ...Object.values(hidden).flat(),
        ...Object.values(notes).flatMap((perField) => Object.keys(perField)),
        ...Object.keys(onlyOn),
    ]);
}

function withRules(field: Field, path: string, rules: BlockRules): Field {
    if (!pathsOf(rules).has(path)) {
        return field;
    }
    const own = field.admin?.condition;
    const condition: Condition = (data, siblingData, about) =>
        !isHidden(rules, path, readEditedPage(data, about.blockData)) &&
        (own?.(data, siblingData, about) ?? true);
    const notes = notesOf(rules, path);
    const hasNotes = Object.keys(notes).length > 0;
    return {
        ...field,
        admin: {
            ...field.admin,
            condition,
            ...(hasNotes && {
                components: {
                    ...field.admin?.components,
                    Description: {
                        path: '/content/admin/page-note#PageNote',
                        serverProps: { notes },
                    },
                },
            }),
        },
    } as Field;
}

function applyRules(
    fields: readonly Field[],
    rules: BlockRules,
    seen: Set<string>,
    parent = '',
): Field[] {
    return fields.map((field) => {
        const name = 'name' in field ? field.name : undefined;
        const path = name === undefined ? parent : `${parent}${name}`;
        const below = name === undefined ? parent : `${path}.`;
        const inside =
            'fields' in field
                ? ({
                      ...field,
                      fields: applyRules(field.fields, rules, seen, below),
                  } as Field)
                : field;
        if (name === undefined) {
            return inside;
        }
        seen.add(path);
        return withRules(inside, path, rules);
    });
}

function mark(): TextField {
    return {
        admin: {
            disableListColumn: true,
            disableListFilter: true,
            hidden: true,
        },
        hooks: { afterRead: [markEditedPage] },
        name: EDITED_PAGE_FIELD,
        type: 'text',
        virtual: true,
    };
}

export function forPages(block: string, fields: Field[]): Field[] {
    const rules = rulesOf(block);
    const paths = pathsOf(rules);
    if (paths.size === 0) {
        return fields;
    }
    const seen = new Set<string>();
    const changed = applyRules(fields, rules, seen);
    const missing = [...paths].filter((path) => !seen.has(path));
    if (missing.length > 0) {
        throw new Error(
            `The block ${block} misses the fields ${missing.join(', ')} of page-field-rules.ts.`,
        );
    }
    return [...changed, mark()];
}

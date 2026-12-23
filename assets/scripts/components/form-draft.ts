import * as z from 'zod/mini';

import { forgetTab, readTab, writeTab } from '~/scripts/utils';

const STORAGE_KEY = 'mino-form-draft';
const LONGEST_MS = 60 * 60 * 1000;
const SKIPPED_TYPES = new Set(['hidden', 'password', 'submit', 'button']);

const draftSchema = z.object({
    owner: z.string(),
    path: z.string(),
    place: z.string(),
    savedAt: z.number(),
    values: z.array(z.tuple([z.string(), z.string()])),
});

type Draft = z.infer<typeof draftSchema>;
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function controls(root: ParentNode): Control[] {
    return Array.from(
        root.querySelectorAll<Control>(
            'input[name], select[name], textarea[name]',
        ),
    ).filter(({ type }) => !SKIPPED_TYPES.has(type));
}

function isToggle(control: Control): control is HTMLInputElement {
    return control.type === 'checkbox' || control.type === 'radio';
}

function read(): Draft | null {
    const draft = draftSchema.safeParse(
        JSON.parse(readTab(STORAGE_KEY) ?? 'null'),
    );

    return draft.success && Date.now() - draft.data.savedAt < LONGEST_MS
        ? draft.data
        : null;
}

function currentPath(): string {
    return window.location.pathname + window.location.search;
}

export function keepDraft(place: HTMLElement, form: HTMLFormElement): void {
    const owner = place.dataset['minoFormOwner'];
    const values = controls(form)
        .filter((control) => !isToggle(control) || control.checked)
        .map(({ name, value }): [string, string] => [name, value]);
    if (!owner || values.length === 0) {
        return;
    }

    const draft: Draft = {
        owner,
        path: currentPath(),
        place: place.dataset['minoFormPlace'] ?? '',
        savedAt: Date.now(),
        values,
    };
    writeTab(STORAGE_KEY, JSON.stringify(draft));
}

export function restoreDraft(place: HTMLElement): void {
    const owner = place.dataset['minoFormOwner'];
    const draft = owner ? read() : null;
    if (!draft || draft.place !== place.dataset['minoFormPlace']) {
        return;
    }
    if (draft.owner !== owner) {
        forgetTab(STORAGE_KEY);

        return;
    }
    if (draft.path !== currentPath()) {
        window.location.replace(draft.path);

        return;
    }

    forgetTab(STORAGE_KEY);
    for (const control of controls(place)) {
        const values = draft.values
            .filter(([name]) => name === control.name)
            .map(([, value]) => value);
        if (isToggle(control)) {
            control.checked = values.includes(control.value);
        } else if (values[0] !== undefined) {
            control.value = values[0];
        }
    }
}

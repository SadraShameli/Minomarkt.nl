import 'server-only';

import { cache } from 'react';

import { isOwner } from '~/content/sign-in/is-owner';

const SHOWN_AS_DRAFT: ReadonlySet<string> = new Set([
    'logos',
    'menus',
    'questions',
    'quotes',
]);

const readPreview = cache(() => ({ isOn: false }));

export async function openDrafts(): Promise<boolean> {
    if (!(await isOwner())) {
        return false;
    }
    readPreview().isOn = true;
    return true;
}

export function showsDrafts(collection: string): boolean {
    return SHOWN_AS_DRAFT.has(collection) && readPreview().isOn;
}

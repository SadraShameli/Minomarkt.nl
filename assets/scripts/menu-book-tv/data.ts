import * as z from 'zod/mini';

import {
    InvalidPayloadError,
    MissingPayloadError,
    UnreadablePayloadError,
} from '~/scripts/menu-book-tv/errors';

import type { MenuPayload } from './types';

import { MenuPayloadSchema } from './types';

z.config(z.locales.en());

function readJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch (error) {
        throw new UnreadablePayloadError(
            error instanceof SyntaxError ? error.message : String(error),
        );
    }
}

export function parsePayload(root: HTMLElement): MenuPayload {
    const text = root.querySelector<HTMLScriptElement>(
        '[data-mino-menu-book-tv-payload]',
    )?.textContent;
    if (!text) {
        throw new MissingPayloadError();
    }

    const result = MenuPayloadSchema.safeParse(readJson(text));
    if (!result.success) {
        throw new InvalidPayloadError(z.prettifyError(result.error));
    }

    return result.data;
}

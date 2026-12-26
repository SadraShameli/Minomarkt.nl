import 'server-only';

import { CodeInput } from '@minomarkt/shared/shapes/answers';
import { Id } from '@minomarkt/shared/shapes/basics';
import { cookies, draftMode } from 'next/headers';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';

import { PREVIEW_COOKIE } from './preview-cookie';

const PREVIEW_SECONDS = 60 * 60;

export const Preview = z.object({
    address: Id,
    code: CodeInput.shape.code,
    kind: z.enum([LinkKind.Dish, LinkKind.Package]),
});
export type Preview = z.infer<typeof Preview>;

function parse(text: string | undefined): unknown {
    try {
        return JSON.parse(text ?? 'null');
    } catch {
        return null;
    }
}

export async function startPreview(preview: Preview): Promise<void> {
    (await draftMode()).enable();
    (await cookies()).set({
        httpOnly: true,
        maxAge: PREVIEW_SECONDS,
        name: PREVIEW_COOKIE,
        path: '/',
        sameSite: 'lax',
        secure: true,
        value: JSON.stringify(preview),
    });
}

export async function readPreviewCode(
    kind: Preview['kind'],
    address: string,
): Promise<string | null> {
    if (!(await draftMode()).isEnabled) {
        return null;
    }
    const kept = Preview.safeParse(
        parse((await cookies()).get(PREVIEW_COOKIE)?.value),
    );
    return kept.success &&
        kept.data.kind === kind &&
        kept.data.address === address
        ? kept.data.code
        : null;
}

'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import { OwnDataKind } from '~/lib/own-data-kind';
import { readPrivacyFile } from '~/server/shop';

const Wanted = CodeInput.extend({ kind: z.enum(OwnDataKind) });

export interface OwnDataFile {
    readonly content: string;
}

export async function downloadOwnData(
    code: string,
    kind: OwnDataKind,
): Promise<OwnDataFile | Refusal> {
    const input = Wanted.safeParse({ code, kind });
    if (!input.success) {
        return { code: ProblemCode.LinkUnknown, values: {} };
    }
    const file = await readPrivacyFile(
        { code: input.data.code },
        input.data.kind,
    );
    return isProblem(file) ? file : { content: await file.text() };
}

'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    CodeInput,
    isProblem,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';
import * as z from 'zod';

import { OwnDataKind, readPrivacyFile } from '~/server/shop';

import { FileKind } from './file-kinds';

const Wanted = CodeInput.extend({ kind: z.enum(FileKind) });

const CONTENT_OF = {
    [FileKind.ForMachines]: OwnDataKind.ForMachines,
    [FileKind.Readable]: OwnDataKind.Readable,
} as const satisfies Readonly<Record<FileKind, OwnDataKind>>;

export interface OwnDataFile {
    readonly content: string;
}

export async function downloadOwnData(
    code: string,
    kind: FileKind,
): Promise<OwnDataFile | Refusal> {
    const input = Wanted.safeParse({ code, kind });
    if (!input.success) {
        return { code: ProblemCode.LinkUnknown, values: {} };
    }
    const file = await readPrivacyFile(
        { code: input.data.code },
        CONTENT_OF[input.data.kind],
    );
    return isProblem(file) ? file : { content: await file.text() };
}

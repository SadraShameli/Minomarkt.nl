'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    CodeInput,
    isProblem,
    type Refusal,
} from '@minomarkt/shared/shapes/answers';

import { readPrivacyFile } from '~/server/shop';

export interface OwnDataFile {
    readonly content: string;
}

export async function downloadOwnData(
    code: string,
): Promise<OwnDataFile | Refusal> {
    const input = CodeInput.safeParse({ code });
    if (!input.success) {
        return { code: ProblemCode.LinkUnknown, values: {} };
    }
    const file = await readPrivacyFile(input.data);
    return isProblem(file) ? file : { content: await file.text() };
}

import { LimitName } from '@minomarkt/shared/limits';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { NextRequest } from 'next/server';
import * as z from 'zod';

import { AskedScreens } from '~/features/menu-designs/files/design-page';
import {
    type FileFault,
    NOT_MADE,
    TOO_MANY_FILES,
} from '~/features/menu-designs/files/file-fault';
import { findMenuFile } from '~/features/menu-designs/files/file-names';
import {
    knownDesigns,
    makeMenuFile,
} from '~/features/menu-designs/files/make-file';
import { FileType } from '~/features/menu-designs/format/file-type';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';
import { loadDesigns } from '~/features/menu-designs/menu/load-designs';
import { readVisitorAddress } from '~/server/visitor-address';
import { startTry } from '~/server/wrong-tries';

const HEADERS = {
    'cache-control': 'no-store, private',
    'x-robots-tag': 'noindex',
} as const;

const TYPES: Readonly<Record<FileType, string>> = {
    [FileType.Pdf]: 'application/pdf',
    [FileType.Png]: 'image/png',
};

const UNKNOWN_VISITOR = 'unknown';

const Question = z.object({
    screens: AskedScreens.nullable(),
    theme: z.enum(ScreenTheme).nullable(),
});

interface Place {
    readonly params: Promise<{ readonly file: string }>;
}

function refuse(
    fault: FileFault,
    status: number,
    headers: Readonly<Record<string, string>> = {},
): Response {
    return Response.json(fault, {
        headers: { ...HEADERS, ...headers },
        status,
    });
}

function answerUnknown(): Response {
    return new Response('Dit bestand bestaat niet.', {
        headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' },
        status: 404,
    });
}

export async function GET(
    request: NextRequest,
    { params }: Place,
): Promise<Response> {
    const { file: name } = await params;
    const { searchParams } = request.nextUrl;
    const question = Question.safeParse({
        screens: searchParams.get('screens'),
        theme: searchParams.get('theme'),
    });
    if (!question.success) {
        return answerUnknown();
    }
    const loaded = await loadDesigns();
    if (isProblem(loaded)) {
        return refuse(NOT_MADE, 503);
    }
    const file = findMenuFile(
        { ...question.data, name },
        knownDesigns(loaded),
    );
    if (file === null) {
        return answerUnknown();
    }
    const visitor = (await readVisitorAddress()) ?? UNKNOWN_VISITOR;
    const { waitSeconds } = await startTry(LimitName.MenuFiles, visitor);
    if (waitSeconds > 0) {
        return refuse(TOO_MANY_FILES, 429, {
            'retry-after': String(waitSeconds),
        });
    }
    const { content, fault } = await makeMenuFile(file, loaded);
    if (fault !== null) {
        return refuse(fault, 503);
    }
    return new Response(content, {
        headers: {
            ...HEADERS,
            'content-disposition': `attachment; filename="${name}"`,
            'content-type': TYPES[file.type],
        },
    });
}

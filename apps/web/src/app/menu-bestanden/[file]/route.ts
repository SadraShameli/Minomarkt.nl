import { isProblem } from '@minomarkt/shared/shapes/answers';
import { DEFAULT_LOCALE, Locale } from '@minomarkt/shared/values/locale';
import type { NextRequest } from 'next/server';
import * as z from 'zod';

import { readStaff } from '~/content/sign-in/medusa-staff';
import { PageQuestion } from '~/features/menu-designs/files/design-page';
import {
    type FileFault,
    NOT_MADE,
} from '~/features/menu-designs/files/file-fault';
import { menuFileName } from '~/features/menu-designs/files/file-names';
import { makeMenuFile } from '~/features/menu-designs/files/make-file';
import { FileType } from '~/features/menu-designs/format/screen-format';
import { loadDesigns } from '~/features/menu-designs/menu/load-designs';

const HEADERS = {
    'cache-control': 'no-store, private',
    'x-robots-tag': 'noindex',
} as const;

const TYPES: Readonly<Record<FileType, string>> = {
    [FileType.Pdf]: 'application/pdf',
    [FileType.Png]: 'image/png',
};

const Question = z
    .object({
        ...PageQuestion.shape,
        design: z.string().min(1),
        language: z.enum(Locale).default(DEFAULT_LOCALE),
        type: z.enum(FileType),
    })
    .refine(
        ({ screens, type }) => type === FileType.Pdf || screens.length === 1,
    );

function refuse(fault: FileFault, status: number): Response {
    return Response.json(fault, { headers: HEADERS, status });
}

function answerUnknown(): Response {
    return new Response(null, { headers: HEADERS, status: 404 });
}

export async function GET(request: NextRequest): Promise<Response> {
    if ((await readStaff(request.headers, request.method)) === null) {
        return refuse(NOT_MADE, 401);
    }
    const question = Question.safeParse(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!question.success) {
        return answerUnknown();
    }
    const loaded = await loadDesigns();
    if (isProblem(loaded)) {
        return refuse(NOT_MADE, 503);
    }
    const { design: address, language: locale, ...asked } = question.data;
    const file = { ...asked, address, locale };
    const { content, fault } = await makeMenuFile(file, loaded);
    if (fault !== null) {
        return refuse(fault, 503);
    }
    return new Response(content, {
        headers: {
            ...HEADERS,
            'content-disposition': `attachment; filename="${menuFileName(file)}"`,
            'content-type': TYPES[file.type],
        },
    });
}

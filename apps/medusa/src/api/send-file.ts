import type { MedusaResponse } from '@medusajs/framework/http';
import { ReportFileType } from '@minomarkt/shared/values/staff-actions';
import { create } from 'content-disposition';

import {
    FileKind,
    type PrintedFile,
} from '~/workflows/documents/render-document';

const CONTENT_TYPES = {
    [FileKind.Html]: 'text/html; charset=utf-8',
    [FileKind.Pdf]: 'application/pdf',
    [FileKind.Png]: 'image/png',
    [ReportFileType.Csv]: 'text/csv; charset=utf-8',
} as const satisfies Readonly<Record<FileKind | ReportFileType, string>>;

interface FileToSend extends Pick<PrintedFile, 'content' | 'name'> {
    readonly kind: FileKind | ReportFileType;
}

export function sendFile(
    response: MedusaResponse,
    { content, kind, name }: FileToSend,
    opens: 'attachment' | 'inline' = 'attachment',
): void {
    response.setHeader('Cache-Control', 'no-store, private');
    response.setHeader('X-Robots-Tag', 'noindex');
    if (kind !== FileKind.Html) {
        response.setHeader(
            'Content-Disposition',
            opens === 'inline'
                ? create(name, { type: opens })
                : `attachment; filename="${name}"`,
        );
    }
    response.type(CONTENT_TYPES[kind]).send(content);
}

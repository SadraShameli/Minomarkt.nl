import type { MedusaResponse } from '@medusajs/framework/http';

import {
    FileKind,
    type PrintedFile,
} from '../workflows/documents/render-document.ts';

export function sendFile(
    response: MedusaResponse,
    { content, kind, name, type }: PrintedFile,
    opens: 'attachment' | 'inline' = 'attachment',
): void {
    response.setHeader('Cache-Control', 'no-store, private');
    response.setHeader('X-Robots-Tag', 'noindex');
    if (kind !== FileKind.Html) {
        response.setHeader(
            'Content-Disposition',
            `${opens}; filename="${name}"`,
        );
    }
    response.type(type).send(content);
}

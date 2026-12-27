import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';

import { checkPreviewCode } from '../workflows/catalogue/preview-code.ts';

export function readDraftId(
    { query }: MedusaRequest,
    response: MedusaResponse<never>,
): string | null {
    const question = CodeInput.safeParse(query);
    if (!question.success) {
        return null;
    }
    response.set('cache-control', 'no-store');
    return checkPreviewCode(question.data.code);
}

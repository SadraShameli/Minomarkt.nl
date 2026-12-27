import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    readStylesheet,
    STYLESHEETS,
} from '@minomarkt/print/styles/stylesheets';
import { PaperLayout } from '@minomarkt/shared/values/order';

const NOT_FOUND = 404;

export async function GET(
    { params }: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const paper = Object.values(PaperLayout).find(
        (one) => STYLESHEETS[one] === params.file,
    );
    if (paper === undefined) {
        response.sendStatus(NOT_FOUND);
        return;
    }
    response.setHeader('Cache-Control', 'no-cache');
    response.type('text/css').send(await readStylesheet(paper));
}

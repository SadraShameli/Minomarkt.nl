import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Channel } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../../../../lib/problem.ts';
import { actorOf } from '../../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    kindOf,
    TAX_KINDS,
} from '../../../../../workflows/reports/asked-report.ts';
import { noteStoredDownload } from '../../../../../workflows/reports/make-report.ts';
import {
    readAsked,
    StoredFileQuestion,
} from '../../../../../workflows/reports/report-query.ts';
import {
    openStoredFile,
    readFileState,
} from '../../../../../workflows/reports/stored-file.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';
import { answerFile, sendReportFile } from '../answer.ts';

async function answerStored(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const { download, id } = readBody(StoredFileQuestion, query);
    const actor = actorOf(await requireStaff(scope, auth));
    if (!download) {
        response
            .set('cache-control', 'no-store, private')
            .json(await readFileState(scope, id, actor));
        return;
    }
    const file = await openStoredFile(scope, id, actor);
    await noteStoredDownload(scope, actor, Channel.Dashboard, file);
    sendReportFile(response, file);
}

export async function GET(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    if (request.query.id !== undefined) {
        return answerStored(request, response);
    }
    const asked = readAsked(request.query);
    if (TAX_KINDS.includes(kindOf(asked))) {
        throwProblem(ProblemCode.NotFound, {});
    }
    await answerFile(request, response, asked);
}

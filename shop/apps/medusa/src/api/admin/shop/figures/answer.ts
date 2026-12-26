import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import { Channel } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../../../lib/problem.ts';
import { actorOf } from '../../../../modules/staff/access/log.ts';
import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    actionFor,
    type AskedReport,
    kindOf,
    readAskedReport,
    ReportName,
} from '../../../../workflows/reports/asked-report.ts';
import {
    type FileAnswer,
    makeReport,
} from '../../../../workflows/reports/make-report.ts';
import {
    actionToSee,
    FileQuestion,
} from '../../../../workflows/reports/report-query.ts';
import {
    contentTypeOf,
    type MadeFile,
} from '../../../../workflows/reports/stored-file.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

type Request = AuthenticatedMedusaRequest;

export function sendReportFile(
    response: MedusaResponse,
    file: MadeFile,
): void {
    response
        .set({
            'cache-control': 'no-store, private',
            'content-disposition': `attachment; filename="${file.name}"`,
            'content-type': contentTypeOf(file),
            'x-robots-tag': 'noindex',
        })
        .send(file.content);
}

export async function answerReport(
    { auth_context: auth, scope }: Request,
    response: MedusaResponse<ReportView>,
    asked: AskedReport,
): Promise<void> {
    await requireStaff(scope, auth, actionToSee(asked));
    if (asked.report === ReportName.Orders) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { view } = await readAskedReport(scope, asked, new Date());
    response.set('cache-control', 'no-store, private').json(view);
}

export async function answerFile(
    { auth_context: auth, query, scope }: Request,
    response: MedusaResponse,
    asked: AskedReport,
): Promise<void> {
    const person = await requireStaff(scope, auth, actionFor(kindOf(asked)));
    const answer: FileAnswer = await makeReport(scope, {
        actor: actorOf(person),
        asked,
        channel: Channel.Dashboard,
        type: readBody(FileQuestion, query).type,
    });
    if ('id' in answer) {
        response.status(202).json(answer);
        return;
    }
    sendReportFile(response, answer.file);
}

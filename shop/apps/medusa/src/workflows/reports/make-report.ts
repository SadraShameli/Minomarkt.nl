import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    ReportFileType,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';

import { throwProblem } from '../../lib/problem.ts';
import {
    type StaffActor,
    writeLog,
} from '../../modules/staff/access/log.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { logAction, type LogActionInput } from '../access/log-action.ts';
import { askRender } from '../documents/render-document.ts';
import {
    actionFor,
    type AskedReport,
    kindOf,
    periodAsked,
    readAskedReport,
    type ReadReport,
    ReportName,
    TAX_KINDS,
} from './asked-report.ts';
import { reportPage } from './file-layout.tsx';
import { FILE_STYLE } from './file-style.ts';
import {
    type OrderExportQuestion,
    readOrderExport,
} from './read/order-export.ts';
import { keepFile, type MadeFile, markFileFailed } from './stored-file.ts';
import { cellText, reportTable, rowsOf, toTable } from './table-file.ts';

const FILE_ID = 'repfile';
const HEAD_END = '</head>';
const MOST_ROWS_AT_ONCE = 10_000;
const PAPER = { heightMm: 297, widthMm: 210 };
const IMAGE = { scale: 2, size: { widthPx: 794 } };
const TOO_LARGE = 422;

export const FileRefusal = {
    ChoosePdf: 'choose_pdf',
    RenderFailed: 'render_failed',
} as const;

export type FileRefusal = (typeof FileRefusal)[keyof typeof FileRefusal];

export interface FileRequest {
    readonly actor: StaffActor;
    readonly asked: AskedReport;
    readonly channel: Channel;
    readonly type: ReportFileType;
}

interface BackgroundFile extends FileRequest {
    readonly askedAt: Moment;
    readonly id: string;
}

export type FileAnswer =
    | { readonly file: MadeFile }
    | { readonly id: string };

function refuseFile(state: FileRefusal): never {
    return throwProblem(ProblemCode.NotPossibleNow, {
        at: null,
        person: null,
        state,
    });
}

function fileName({ asked, type }: FileRequest, now: Date): string {
    const period = periodAsked(asked, now);
    const days =
        period === null
            ? 'totaal'
            : [...new Set([period.from, period.to])].join('-tot-');
    return `mino-${kindOf(asked)}-${days}.${type}`;
}

async function askFile(
    type: Exclude<ReportFileType, typeof ReportFileType.Csv>,
    html: string,
): Promise<Buffer> {
    try {
        return type === ReportFileType.Pdf
            ? await askRender('pdf', { html, paper: PAPER })
            : await askRender('image', { html, ...IMAGE });
    } catch (error) {
        if (
            type === ReportFileType.Png &&
            error instanceof Error &&
            error.cause === TOO_LARGE
        ) {
            return refuseFile(FileRefusal.ChoosePdf);
        }
        captureException(error);
        return refuseFile(FileRefusal.RenderFailed);
    }
}

async function contentOf(
    { view, warning }: ReadReport,
    { actor, type }: FileRequest,
): Promise<Buffer> {
    const { legalName } = await readSettings(SettingGroup.Company);
    const frame = {
        brand: legalName || SHOP_NAME,
        madeBy: actor.name,
        warning,
    };
    if (type === ReportFileType.Csv) {
        return Buffer.from(reportTable(view, frame), 'utf8');
    }
    const html = reportPage(view, frame).replace(
        HEAD_END,
        () => `<style>${FILE_STYLE}</style>${HEAD_END}`,
    );
    return askFile(type, html);
}

async function ordersTable(
    scope: MedusaContainer,
    question: OrderExportQuestion,
): Promise<Buffer> {
    const { columns, turns } = await readOrderExport(scope, question);
    const rows: string[][] = [[...columns]];
    for await (const lines of turns) {
        rows.push(...lines.map((line) => line.map(cellText)));
    }
    return Buffer.from(toTable(rows), 'utf8');
}

function logEntry(
    { actor, asked, channel, type }: FileRequest,
    key: string,
    now: Date,
): LogActionInput {
    const kind = kindOf(asked);
    const period = periodAsked(asked, now);
    const about = {
        channel,
        key,
        person: actor,
        result: ActionResult.Done,
        subject: null,
    };
    const days =
        period === null ? {} : { from: period.from, until: period.to };
    return TAX_KINDS.includes(kind)
        ? {
              ...about,
              action: StaffAction.TaxDownload,
              details: { ...days, type },
          }
        : {
              ...about,
              action: StaffAction.FiguresDownload,
              details: { ...days, report: kind, type },
          };
}

const addFileRow = createStep(
    'add-report-file',
    async ({ actor, asked, id }: BackgroundFile, { container }) => {
        const system = container.resolve<SystemService>(SYSTEM_MODULE);
        const [known] = await system.listReportFiles({ id }, { take: 1 });
        if (known) {
            return new StepResponse(id, null);
        }
        await system.createReportFiles({
            id,
            kind: kindOf(asked),
            person: actor.staffId,
        });
        return new StepResponse(id, id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<SystemService>(SYSTEM_MODULE)
                .deleteReportFiles(id);
        }
    },
);

const fillFile = createStep(
    { async: true, name: 'fill-report-file' },
    async (request: BackgroundFile, { container }) => {
        const { asked, askedAt, id, type } = request;
        const now = new Date(askedAt);
        try {
            const content =
                asked.report === ReportName.Orders
                    ? await ordersTable(container, asked.question)
                    : await contentOf(
                          await readAskedReport(container, asked, now),
                          request,
                      );
            await keepFile(container, id, {
                content,
                name: fileName(request, now),
                type,
            });
        } catch (error) {
            captureException(error);
            await markFileFailed(container, id);
        }
        return new StepResponse(id);
    },
);

export const makeReportFile = createWorkflow(
    'make-report',
    (request: WorkflowData<BackgroundFile>) => {
        addFileRow(request);
        logAction(
            transform({ request }, ({ request: given }) =>
                logEntry(given, given.id, new Date(given.askedAt)),
            ),
        );
        fillFile(request);
        return new WorkflowResponse(request.id);
    },
);

async function startInBackground(
    scope: MedusaContainer,
    request: FileRequest,
    now: Date,
): Promise<FileAnswer> {
    const id = generateEntityId(undefined, FILE_ID);
    await makeReportFile(scope).run({
        input: { ...request, askedAt: now.toISOString(), id },
    });
    return { id };
}

export async function makeReport(
    scope: MedusaContainer,
    asked: FileRequest,
): Promise<FileAnswer> {
    const now = new Date();
    if (asked.asked.report === ReportName.Orders) {
        return startInBackground(
            scope,
            { ...asked, type: ReportFileType.Csv },
            now,
        );
    }
    const report = await readAskedReport(scope, asked.asked, now);
    if (rowsOf(report.view) > MOST_ROWS_AT_ONCE) {
        return startInBackground(scope, asked, now);
    }
    const file: MadeFile = {
        content: await contentOf(report, asked),
        name: fileName(asked, now),
        type: asked.type,
    };
    await writeLog(scope, logEntry(asked, randomUUID(), now));
    return { file };
}

export async function noteStoredDownload(
    scope: MedusaContainer,
    actor: StaffActor,
    channel: Channel,
    { kind, type }: Pick<MadeFile, 'type'> & { readonly kind: string },
): Promise<void> {
    const about = {
        channel,
        key: randomUUID(),
        person: actor,
        result: ActionResult.Done,
        subject: null,
    };
    await writeLog(
        scope,
        actionFor(kind) === StaffAction.TaxDownload
            ? { ...about, action: StaffAction.TaxDownload, details: { type } }
            : {
                  ...about,
                  action: StaffAction.FiguresDownload,
                  details: { report: kind, type },
              },
    );
}

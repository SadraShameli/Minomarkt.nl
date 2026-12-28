import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { PRIVACY_FILE_MINUTES } from '@minomarkt/shared/link-validity';
import { ProblemCode } from '@minomarkt/shared/problems';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    LinkKind,
    PrivacyKind,
    PrivacyState,
} from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { addDays, addMinutes } from 'date-fns';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import type { PrivacyRequest } from '~/modules/people/models/privacy-request';
import { peopleOf } from '~/modules/people/people-of';
import { actorOf, writeLog } from '~/modules/staff/access/log';
import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';
import { decryptText, encryptText } from '~/modules/system/settings/cipher';
import { queueMessage } from '~/workflows/messages/queue-message';

import { DataFile, DataFileType, fileName, writeDataFile } from './data-file';
import { exportPersonData } from './erase/index';
import type { PersonData } from './erase/source';
import { AskedPerson, questionOf } from './privacy-question';
import { findCheckedPerson } from './read/data-preview';
import { findPersonData } from './read/person-data';

const FILE_PAGE = '/mijn-gegevens/';
const MINUTES_FOR_ONE_TURN = 15;
const DAYS_TO_TRY = 8;

export const ExportPersonInput = AskedPerson.extend({
    type: z.enum(DataFileType).default(DataFileType.Html),
}).strict();

export type ExportPersonInput = z.infer<typeof ExportPersonInput>;

export interface WrittenFile {
    readonly content: string;
    readonly name: string;
    readonly type: DataFileType;
}

type RequestRow = InferTypeOf<typeof PrivacyRequest>;

interface ReadyCopy {
    readonly address: string;
    readonly contact: string;
    readonly expiresAt: string;
}

async function makeDataFile(
    scope: MedusaContainer,
    person: PersonData,
    language: Locale,
): Promise<DataFile> {
    return DataFile.parse({
        language,
        madeAt: new Date().toISOString(),
        parts: await exportPersonData(scope, person, language),
    });
}

function writtenAs(file: DataFile, type: DataFileType): WrittenFile {
    return {
        content: writeDataFile(file, type),
        name: fileName(file.madeAt, type),
        type,
    };
}

export async function requirePrivacyRequest(
    scope: MedusaContainer,
    id: string,
): Promise<RequestRow> {
    const [request] = await peopleOf(scope).listPrivacyRequests(
        { id },
        { take: 1 },
    );
    return request ?? throwProblem(ProblemCode.NotFound, {});
}

const takeRequestStep = createStep(
    'take-request-for-copy',
    async (requestId: string, { container }) => {
        const isTaken = await peopleOf(container).takePrivacyRequest({
            id: requestId,
            kind: PrivacyKind.Copy,
            until: addMinutes(new Date(), MINUTES_FOR_ONE_TURN),
        });
        if (!isTaken) {
            return new StepResponse({ isTaken });
        }
        const { contact, created_at: askedAt } = await requirePrivacyRequest(
            container,
            requestId,
        );
        const isPossible =
            contact !== null && addDays(askedAt, DAYS_TO_TRY) > new Date();
        if (!isPossible) {
            await peopleOf(container).updatePrivacyRequests({
                done_at: new Date(),
                id: requestId,
                next_attempt_at: null,
                state: PrivacyState.Failed,
            });
        }
        return new StepResponse({ isTaken: isPossible });
    },
);

const makeCopyStep = createStep(
    'make-copy-of-person',
    async (requestId: string, { container }) => {
        const people = peopleOf(container);
        const request = await requirePrivacyRequest(container, requestId);
        if (request.contact === null) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const { person } = await findPersonData(
            container,
            questionOf({ contact: request.contact }),
        );
        const file = await makeDataFile(
            container,
            person,
            StoredLocale.parse(request.language),
        );
        const expiresAt = addMinutes(new Date(), PRIVACY_FILE_MINUTES);
        const link = await people.makeLink({
            kind: LinkKind.Privacy,
            subject: requestId,
            target: request.contact,
        });
        await people.updateOneTimeLinks({
            expires_at: expiresAt,
            id: link.id,
        });
        await people.updatePrivacyRequests({
            done_at: new Date(),
            file: encryptText(JSON.stringify(file)),
            file_ends_at: expiresAt,
            id: requestId,
            next_attempt_at: null,
            state: PrivacyState.Done,
        });
        const ready: ReadyCopy = {
            address: `${FILE_PAGE}?${new URLSearchParams({ code: link.code })}`,
            contact: request.contact,
            expiresAt: expiresAt.toISOString(),
        };
        return new StepResponse(ready, {
            linkId: link.id,
            nextAttemptAt: request.next_attempt_at?.toISOString() ?? null,
            requestId,
        });
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        const people = peopleOf(container);
        await people.deleteOneTimeLinks(undo.linkId);
        await people.updatePrivacyRequests({
            done_at: null,
            file: null,
            file_ends_at: null,
            id: undo.requestId,
            next_attempt_at:
                undo.nextAttemptAt === null
                    ? null
                    : new Date(undo.nextAttemptAt),
            state: PrivacyState.Working,
        });
    },
);

export const exportPerson = createWorkflow(
    'export-person',
    ({ requestId }: WorkflowData<{ readonly requestId: string }>) => {
        const taken = takeRequestStep(requestId);
        when(
            'copy-is-ours-to-make',
            { taken },
            (given) => given.taken.isTaken,
        ).then(() => {
            const copy = makeCopyStep(requestId);
            queueMessage(
                transform({ copy, requestId }, (given) => ({
                    key: `account:${MessageKind.PrivacyCopyReady}:${given.requestId}`,
                    kind: MessageKind.PrivacyCopyReady,
                    receiver: given.copy.contact,
                    subject: {
                        id: given.requestId,
                        type: 'privacy_request',
                    },
                    values: {
                        address: given.copy.address,
                        expiresAt: given.copy.expiresAt,
                    },
                })),
            );
        });
        return new WorkflowResponse(taken);
    },
);

export async function readCopyByLink(
    scope: MedusaContainer,
    code: string,
    type: DataFileType,
    language: Locale,
): Promise<WrittenFile> {
    const { kind, subject } = await peopleOf(scope).lookAtLink({ code });
    if (kind !== LinkKind.Privacy || subject === null) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    const [request] = await peopleOf(scope).listPrivacyRequests(
        { id: subject, kind: PrivacyKind.Copy },
        { take: 1 },
    );
    if (!request) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    const { contact, file, file_ends_at: endsAt } = request;
    if (file === null || endsAt === null || endsAt <= new Date()) {
        return throwProblem(ProblemCode.LinkExpired, {});
    }
    const kept = DataFile.parse(JSON.parse(decryptText(file)));
    if (kept.language === language || contact === null) {
        return writtenAs(kept, type);
    }
    const { person } = await findPersonData(scope, questionOf({ contact }));
    return writtenAs(await makeDataFile(scope, person, language), type);
}

export function exportForStaff(
    scope: MedusaContainer,
    act: StaffAct,
    { type, ...asked }: ExportPersonInput,
): Promise<WrittenFile> {
    const action = StaffAction.PersonExport;
    return logFault(scope, act, { action, subject: null }, async () => {
        const { person } = await findCheckedPerson(scope, asked);
        const file = await makeDataFile(scope, person, DEFAULT_LOCALE);
        await writeLog(scope, {
            action,
            channel: act.channel,
            details: {},
            key: `export-person:${crypto.randomUUID()}`,
            person: actorOf(act.person),
            result: ActionResult.Done,
            subject: person.customerIds[0] ?? person.orderIds[0] ?? null,
        });
        return writtenAs(file, type);
    });
}

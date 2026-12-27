import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CodeInput } from '@minomarkt/shared/shapes/answers';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, Channel, LinkKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService, UsedLink } from '~/modules/people/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import {
    type SavedSetting,
    SettingOutcome,
    type SystemService,
} from '~/modules/system/service';
import { forgetSettings } from '~/modules/system/settings/read';
import { logAction } from '~/workflows/access/log-action';
import { useOneTimeLink } from '~/workflows/account/one-time-links';
import { raiseAlert } from '~/workflows/messages/raise-alert';

const FIELDS = ['shopMailbox'];

interface ConfirmedMailbox {
    readonly address: string;
    readonly linkId: string;
    readonly person: string | null;
}

interface WrittenMailbox {
    readonly version: string | null;
}

type UndoMailbox = Pick<SavedSetting, 'previous' | 'version'>;

const requireNewestStep = createStep(
    'require-newest-mailbox-link',
    async ({ id, subject, target }: UsedLink, { container }) => {
        const [newest] = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listOneTimeLinks(
                { kind: LinkKind.ShopMailbox },
                { order: { created_at: 'DESC', id: 'DESC' }, take: 1 },
            );
        if (target === null || newest?.id !== id) {
            return throwProblem(ProblemCode.LinkExpired, {});
        }
        const confirmed: ConfirmedMailbox = {
            address: target,
            linkId: id,
            person: subject,
        };
        return new StepResponse(confirmed);
    },
);

const writeMailboxStep = createStep(
    'write-shop-mailbox',
    async (
        { address, person }: ConfirmedMailbox,
        { container },
    ): Promise<StepResponse<WrittenMailbox, UndoMailbox | null>> => {
        const result = await container
            .resolve<SystemService>(SYSTEM_MODULE)
            .changeSetting({
                change: (stored) => ({ ...stored, shopMailbox: address }),
                group: SettingGroup.Messages,
                person,
            });
        if (result.outcome !== SettingOutcome.Saved) {
            return new StepResponse({ version: null }, null);
        }
        forgetSettings(SettingGroup.Messages);
        const { previous, version } = result;
        return new StepResponse({ version }, { previous, version });
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        await container
            .resolve<SystemService>(SYSTEM_MODULE)
            .undoSettingChange(SettingGroup.Messages, undo);
        forgetSettings(SettingGroup.Messages);
    },
);

export const confirmMailbox = createWorkflow(
    'confirm-mailbox',
    (input: WorkflowData<CodeInput>) => {
        const confirmed = requireNewestStep(
            useOneTimeLink({ code: input.code, kind: LinkKind.ShopMailbox }),
        );
        const alert = transform(
            { confirmed },
            ({ confirmed: { address, linkId } }) => ({
                subject: { event: linkId, id: 'shop', type: 'shop_mailbox' },
                values: { newEmail: address },
            }),
        );
        raiseAlert(AlertKind.MailboxChanged, alert.subject, alert.values);
        const saved = writeMailboxStep(confirmed);
        when({ saved }, ({ saved: { version } }) => version !== null).then(
            () => {
                const work = transform({ saved }, ({ saved: { version } }) => ({
                    event: { fields: FIELDS, group: SettingGroup.Messages },
                    line: {
                        action: StaffAction.SettingsChange,
                        channel: Channel.System,
                        details: {
                            fields: FIELDS,
                            group: SettingGroup.Messages,
                            versionId: version ?? undefined,
                        },
                        key: `${StaffAction.SettingsChange}:${version}`,
                        person: { kind: ActorKind.System },
                        result: ActionResult.Done,
                        subject: SettingGroup.Messages,
                    },
                }));
                emitEventStep({
                    data: work.event,
                    eventName: ShopEvent.SettingsChanged,
                });
                logAction(work.line);
            },
        );
        return new WorkflowResponse(saved);
    },
);

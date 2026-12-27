import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { Channel, LinkKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { actorOf } from '~/modules/staff/access/log';
import { readSettings } from '~/modules/system/settings/read';
import { logAction } from '~/workflows/access/log-action';
import { makeOneTimeLink } from '~/workflows/account/one-time-links';
import { raiseAlert } from '~/workflows/messages/raise-alert';

export interface ChangeMailboxInput {
    readonly address: string;
    readonly person: StaffPerson;
}

const requireMailOn = createStep('require-mailbox-mail', async () => {
    const { kinds } = await readSettings(SettingGroup.Messages, {
        fresh: true,
    });
    const isMailOn = kinds[MessageKind.ShopMailboxConfirm];
    return isMailOn
        ? new StepResponse(undefined)
        : throwProblem(ProblemCode.MessageOff, {
              kind: MessageKind.ShopMailboxConfirm,
          });
});

export const changeMailbox = createWorkflow(
    'change-mailbox',
    (input: WorkflowData<ChangeMailboxInput>) => {
        requireMailOn();
        const link = makeOneTimeLink({
            kind: LinkKind.ShopMailbox,
            subject: input.person.id,
            target: input.address,
        });
        const work = transform(
            { input, link },
            ({ input: { person }, link: { address, expiresAt, id } }) => ({
                line: {
                    action: StaffAction.SettingsChange,
                    channel: Channel.Dashboard,
                    details: {
                        fields: ['shopMailbox'],
                        group: SettingGroup.Messages,
                    },
                    key: `${StaffAction.SettingsChange}:${id}`,
                    person: actorOf(person),
                    result: ActionResult.Done,
                    subject: SettingGroup.Messages,
                },
                subject: { event: id, id: 'shop', type: 'shop_mailbox' },
                values: { address, expiresAt },
            }),
        );
        raiseAlert(AlertKind.MailboxConfirm, work.subject, work.values, {
            mailbox: input.address,
        });
        logAction(work.line);
        return new WorkflowResponse(
            transform({ link }, ({ link: { id } }) => ({ id })),
        );
    },
);

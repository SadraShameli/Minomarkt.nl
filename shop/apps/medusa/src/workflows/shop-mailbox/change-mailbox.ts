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

import { throwProblem } from '../../lib/problem.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { logAction } from '../access/log-action.ts';
import { raiseAlert } from '../messages/raise-alert.ts';

const CONFIRM_PAGE = '/winkelmail/';

export interface ChangeMailboxInput {
    readonly address: string;
    readonly person: StaffPerson;
}

const makeLinkStep = createStep(
    'make-mailbox-link',
    async ({ address, person }: ChangeMailboxInput, { container }) => {
        const { kinds } = await readSettings(SettingGroup.Messages, {
            fresh: true,
        });
        if (!kinds[MessageKind.ShopMailboxConfirm]) {
            throwProblem(ProblemCode.MessageOff, {
                kind: MessageKind.ShopMailboxConfirm,
            });
        }
        const { code, expiresAt, id } = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .makeLink({
                kind: LinkKind.ShopMailbox,
                subject: person.id,
                target: address,
            });
        return new StepResponse(
            { code, expiresAt: expiresAt.toISOString(), id },
            id,
        );
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deleteOneTimeLinks(id);
        }
    },
);

export const changeMailbox = createWorkflow(
    'change-mailbox',
    (input: WorkflowData<ChangeMailboxInput>) => {
        const link = makeLinkStep(input);
        const work = transform(
            { input, link },
            ({ input: { person }, link: { code, expiresAt, id } }) => ({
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
                values: {
                    address: `${CONFIRM_PAGE}?${new URLSearchParams({ code })}`,
                    expiresAt,
                },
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

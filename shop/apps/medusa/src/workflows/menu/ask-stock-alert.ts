import type { InferTypeOf } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StockAlertInput } from '@minomarkt/shared/shapes/own-dishes';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { countAttempt, giveBackAttempt } from '~/api/limits/count';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { StockAlert } from '~/modules/people/models/stock-alert';
import type { PeopleService } from '~/modules/people/service';
import { readSettings } from '~/modules/system/settings/read';
import { queueMessage } from '../messages/queue-message.ts';
import { mailDishOf } from '../stock-alerts/alert-dish.ts';
import { readMenu } from './read-menu.ts';

const CONFIRM_PAGE = '/voorraadmelding/';
const COUNTED_APART = 'stock_alert|';

type Moments = Pick<
    InferTypeOf<typeof StockAlert>,
    'confirmed_at' | 'sent_at' | 'stopped_at'
>;

interface SavedAlert {
    readonly id: string;
    readonly previous: Moments | null;
}

interface AskedLink {
    readonly alertId: string;
    readonly email: string;
}

const NOT_CONFIRMED: Moments = {
    confirmed_at: null,
    sent_at: null,
    stopped_at: null,
};

const checkDishStep = createStep(
    'check-dish-of-stock-alert',
    async (dishId: string, { container }) => {
        const { kinds } = await readSettings(SettingGroup.Messages);
        if (!kinds[MessageKind.StockAlertConfirm]) {
            throwProblem(ProblemCode.MessageOff, {
                kind: MessageKind.StockAlertConfirm,
            });
        }
        const { dishes } = await readMenu(container);
        const dish = dishes.find(({ id }) => id === dishId);
        if (dish?.availability !== DishAvailability.SoldOut) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        return new StepResponse(mailDishOf(dish));
    },
);

const saveAlertStep = createStep(
    'save-stock-alert',
    async ({ dishId, email }: StockAlertInput, { container }) => {
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        const { emailKey } = personKeys({ email });
        if (emailKey === undefined) {
            throw new Error('A stock alert needs an address');
        }
        return underSmallLock(
            container,
            SmallLock.address(emailKey),
            async () => {
                const [known] = await people.listStockAlerts({
                    dish_id: dishId,
                    email,
                });
                if (known === undefined) {
                    const { id } = await people.createStockAlerts({
                        dish_id: dishId,
                        email,
                    });
                    return new StepResponse<
                        { id: string; isConfirmed: boolean },
                        SavedAlert | null
                    >({ id, isConfirmed: false }, { id, previous: null });
                }
                const { confirmed_at, id, sent_at, stopped_at } = known;
                const hasEnded = sent_at !== null || stopped_at !== null;
                if (hasEnded) {
                    await people.updateStockAlerts({ ...NOT_CONFIRMED, id });
                }
                return new StepResponse<
                    { id: string; isConfirmed: boolean },
                    SavedAlert | null
                >(
                    { id, isConfirmed: !hasEnded && confirmed_at !== null },
                    hasEnded
                        ? {
                              id,
                              previous: { confirmed_at, sent_at, stopped_at },
                          }
                        : null,
                );
            },
        );
    },
    async (saved, { container }) => {
        if (!saved) {
            return;
        }
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        if (saved.previous === null) {
            await people.deleteStockAlerts(saved.id);
        } else {
            await people.updateStockAlerts({
                ...saved.previous,
                id: saved.id,
            });
        }
    },
);

const countMailStep = createStep(
    'count-stock-alert-mail',
    async ({
        email,
        isConfirmed,
    }: {
        readonly email: string;
        readonly isConfirmed: boolean;
    }) => {
        if (isConfirmed) {
            return new StepResponse<boolean, string | null>(false, null);
        }
        const subject = `${COUNTED_APART}${email}`;
        const { allowed } = await countAttempt(
            LimitName.NewsletterInvite,
            subject,
        );
        return new StepResponse<boolean, string | null>(
            allowed,
            allowed ? subject : null,
        );
    },
    async (subject) => {
        if (subject) {
            await giveBackAttempt(LimitName.NewsletterInvite, subject);
        }
    },
);

const makeLinkStep = createStep(
    'make-stock-alert-link',
    async ({ alertId, email }: AskedLink, { container }) => {
        const { code, expiresAt, id } = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .makeLink({
                kind: LinkKind.StockAlert,
                subject: alertId,
                target: email,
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

export const askStockAlert = createWorkflow(
    'ask-stock-alert',
    (input: WorkflowData<StockAlertInput>) => {
        const wish = transform({ input }, ({ input: { dishId, email } }) => ({
            dishId,
            email: email.toLowerCase(),
        }));
        const dish = checkDishStep(wish.dishId);
        const alert = saveAlertStep(wish);
        const mayMail = countMailStep({
            email: wish.email,
            isConfirmed: alert.isConfirmed,
        });
        when({ mayMail }, (given) => given.mayMail).then(
            () => {
                const link = makeLinkStep({
                    alertId: alert.id,
                    email: wish.email,
                });
                queueMessage(
                    transform(
                        { alert, dish, link, wish },
                        ({ alert, dish, link, wish }) => ({
                            key: `account:${MessageKind.StockAlertConfirm}:${link.id}`,
                            kind: MessageKind.StockAlertConfirm,
                            receiver: wish.email,
                            subject: { id: alert.id, type: 'stock_alert' },
                            values: {
                                address: `${CONFIRM_PAGE}?${new URLSearchParams({ code: link.code })}`,
                                dish,
                                expiresAt: link.expiresAt,
                            },
                        }),
                    ),
                );
            },
        );
    },
);

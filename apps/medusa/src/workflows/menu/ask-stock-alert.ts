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
import type { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { countAttempt, giveBackAttempt } from '~/api/limits/count';
import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { StockAlert } from '~/modules/people/models/stock-alert';
import type { PeopleService } from '~/modules/people/service';
import { queueMessage } from '~/workflows/messages/queue-message';
import { hasMonthRoom } from '~/workflows/messages/tell-mail-limit';
import {
    mailDishOf,
    requireStockAlerts,
    STOCK_ALERT,
    underAddressLock,
} from '~/workflows/stock-alerts/open-alert';

import { readCatalogue } from './read-catalogue';

const CONFIRM_PAGE = '/voorraadmelding/';
const COUNTED_APART = 'stock_alert|';

type Moments = Pick<
    InferTypeOf<typeof StockAlert>,
    'confirmed_at' | 'sent_at' | 'stopped_at'
>;

interface AskedAlert extends StockAlertInput {
    readonly language: Locale;
}

interface SavedAlert {
    readonly id: string;
    readonly previous: (Moments & { readonly language: string }) | null;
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
    async (
        { dishId, language }: Pick<AskedAlert, 'dishId' | 'language'>,
        { container },
    ) => {
        await requireStockAlerts();
        const { dishes } = await readCatalogue(container, null, language);
        const dish = dishes.find(({ id }) => id === dishId);
        if (dish?.availability !== DishAvailability.SoldOut) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        return new StepResponse(mailDishOf(dish));
    },
);

const saveAlertStep = createStep(
    'save-stock-alert',
    async ({ dishId, email, language }: AskedAlert, { container }) => {
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        return underAddressLock(container, email, async () => {
            const [known] = await people.listStockAlerts({
                dish_id: dishId,
                email,
            });
            if (known === undefined) {
                const { id } = await people.createStockAlerts({
                    dish_id: dishId,
                    email,
                    language,
                });
                return new StepResponse<
                    { id: string; isConfirmed: boolean },
                    SavedAlert | null
                >({ id, isConfirmed: false }, { id, previous: null });
            }
            const { confirmed_at, id, sent_at, stopped_at } = known;
            const hasEnded = sent_at !== null || stopped_at !== null;
            const isOther = known.language !== language;
            if (hasEnded || isOther) {
                await people.updateStockAlerts({
                    ...(hasEnded && NOT_CONFIRMED),
                    id,
                    language,
                });
            }
            return new StepResponse<
                { id: string; isConfirmed: boolean },
                SavedAlert | null
            >(
                { id, isConfirmed: !hasEnded && confirmed_at !== null },
                hasEnded || isOther
                    ? {
                          id,
                          previous: {
                              confirmed_at,
                              language: known.language,
                              sent_at,
                              stopped_at,
                          },
                      }
                    : null,
            );
        });
    },
    async (saved, { container }) => {
        if (!saved) {
            return;
        }
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        await (saved.previous === null
            ? people.deleteStockAlerts(saved.id)
            : people.updateStockAlerts({ ...saved.previous, id: saved.id }));
    },
);

const countMailStep = createStep(
    'count-stock-alert-mail',
    async (
        {
            email,
            isConfirmed,
        }: {
            readonly email: string;
            readonly isConfirmed: boolean;
        },
        { container },
    ) => {
        if (
            isConfirmed ||
            !(await hasMonthRoom(container, MessageKind.StockAlertConfirm))
        ) {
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
    (input: WorkflowData<AskedAlert>) => {
        const wish = transform({ input }, ({ input: given }) => ({
            dishId: given.dishId,
            email: given.email.toLowerCase(),
            language: given.language,
        }));
        const dish = checkDishStep(wish);
        const alert = saveAlertStep(wish);
        const mayMail = countMailStep({
            email: wish.email,
            isConfirmed: alert.isConfirmed,
        });
        when({ mayMail }, (given) => given.mayMail).then(() => {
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
                        language: wish.language,
                        receiver: wish.email,
                        subject: { id: alert.id, type: STOCK_ALERT },
                        values: {
                            address: `${CONFIRM_PAGE}?${new URLSearchParams({ code: link.code })}`,
                            dish,
                            expiresAt: link.expiresAt,
                        },
                    }),
                ),
            );
        });
    },
);

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CodeInput } from '@minomarkt/shared/shapes/basics';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import type { Locale } from '@minomarkt/shared/values/locale';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { throwProblem } from '~/lib/problem';
import { hashLinkCode } from '~/modules/people/link-code';
import { readCatalogue } from '~/workflows/menu/read-catalogue';
import { queueMessage } from '~/workflows/messages/queue-message';

import {
    findAlert,
    mailDishOf,
    peopleOf,
    requireStockAlerts,
    STOCK_ALERT,
    type StockAlertRow,
    stopAddressOf,
    underAddressLock,
} from './open-alert';

interface Confirmation extends CodeInput {
    readonly language: Locale;
}

interface Confirmed {
    readonly previousLanguage: string;
    readonly alertId: string;
    readonly linkId: string;
}

function isWaiting(alert: StockAlertRow): boolean {
    return (
        alert.confirmed_at !== null &&
        alert.sent_at === null &&
        alert.stopped_at === null
    );
}

async function wasConfirmedBefore(
    scope: MedusaContainer,
    code: string,
): Promise<boolean> {
    const [link] = await peopleOf(scope).listOneTimeLinks(
        { code_hash: hashLinkCode(LinkKind.StockAlert, code) },
        { take: 1 },
    );
    if (!link?.used_at || link.subject === null) {
        return false;
    }
    const alert = await findAlert(scope, link.subject);
    return alert !== null && isWaiting(alert);
}

async function confirmAlert(
    scope: MedusaContainer,
    { code, language }: Confirmation,
): Promise<Confirmed | null> {
    const people = peopleOf(scope);
    const { id: linkId, subject } = await people.useLink({
        code,
        kind: LinkKind.StockAlert,
    });
    const alert = subject === null ? null : await findAlert(scope, subject);
    if (alert === null) {
        return throwProblem(ProblemCode.LinkUnknown, {});
    }
    return underAddressLock(scope, alert.email, async () => {
        const present = await findAlert(scope, alert.id);
        if (present?.stopped_at !== null) {
            return throwProblem(ProblemCode.LinkExpired, {});
        }
        if (present.confirmed_at !== null) {
            return null;
        }
        await people.updateStockAlerts({
            confirmed_at: new Date(),
            language,
            id: alert.id,
        });
        return {
            alertId: alert.id,
            linkId,
            previousLanguage: present.language,
        };
    });
}

const confirmStep = createStep(
    'confirm-stock-alert-address',
    async (input: Confirmation, { container }) => {
        await requireStockAlerts();
        const confirmed = (await wasConfirmedBefore(container, input.code))
            ? null
            : await confirmAlert(container, input);
        return new StepResponse(confirmed, confirmed);
    },
    async (confirmed, { container }) => {
        if (confirmed) {
            const people = peopleOf(container);
            await people.updateStockAlerts({
                confirmed_at: null,
                language: confirmed.previousLanguage,
                id: confirmed.alertId,
            });
            await people.updateOneTimeLinks({
                id: confirmed.linkId,
                used_at: null,
            });
        }
    },
);

const writeConfirmedStep = createStep(
    'write-stock-alert-confirmed',
    async (confirmed: Confirmed | null, { container }) => {
        const alert =
            confirmed === null
                ? null
                : await findAlert(container, confirmed.alertId);
        if (confirmed === null || alert === null) {
            return new StepResponse(null);
        }
        const language = StoredLocale.parse(alert.language);
        const { dishes } = await readCatalogue(container, null, language);
        const dish = dishes.find(({ id }) => id === alert.dish_id);
        if (!dish) {
            return new StepResponse(null);
        }
        return new StepResponse({
            key: `account:${MessageKind.StockAlertConfirmed}:${confirmed.linkId}`,
            kind: MessageKind.StockAlertConfirmed,
            language,
            receiver: alert.email,
            subject: { id: alert.id, type: STOCK_ALERT },
            values: {
                dish: mailDishOf(dish),
                stopAddress: stopAddressOf(alert.id),
            },
        });
    },
);

export const confirmStockAlert = createWorkflow(
    'confirm-stock-alert',
    (input: WorkflowData<Confirmation>) => {
        const confirmed = confirmStep(input);
        const message = writeConfirmedStep(confirmed);
        when(
            'stock-alert-is-new',
            { message },
            (given) => given.message !== null,
        ).then(() => {
            queueMessage(
                transform({ message }, (given) => {
                    if (given.message === null) {
                        throw new Error('This alert was confirmed before.');
                    }
                    return given.message;
                }),
            );
        });
        return new WorkflowResponse(confirmed);
    },
);

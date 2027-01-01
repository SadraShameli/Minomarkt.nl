import type { MedusaContainer } from '@medusajs/framework/types';
import { forNobody } from '@minomarkt/observability/caller';
import {
    Figure,
    hasFigures,
    setFigure,
} from '@minomarkt/observability/figures';
import { captureError } from '@minomarkt/observability/logger';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';

import {
    readShopFigures,
    type ShopFigures,
} from '~/workflows/running/read/shop-figures';

export const config = {
    name: 'figures',
    schedule: '* * * * *',
};

function tell({
    jobs,
    messages,
    orders,
    outside,
    payments,
}: ShopFigures): void {
    for (const [state, count] of Object.entries(orders)) {
        setFigure(Figure.Orders, count, { state });
    }
    for (const [state, count] of Object.entries(payments)) {
        setFigure(Figure.Payments, count, { state });
    }
    for (const channel of Object.values(MessageChannel)) {
        const found = messages.find((row) => row.channel === channel);
        setFigure(Figure.MessagesFailed, found?.failed ?? 0, { channel });
        setFigure(Figure.MessagesStuck, found?.stuck ?? 0, { channel });
        setFigure(Figure.MessagesWaiting, found?.waiting ?? 0, { channel });
    }
    for (const service of Object.values(OutsideCopyService)) {
        const found = outside.find((row) => row.service === service);
        setFigure(Figure.OutsideFailing, found?.failing ?? 0, { service });
        setFigure(Figure.OutsideWaiting, found?.waiting ?? 0, { service });
    }
    for (const { ageSeconds, isLate, name: task } of jobs) {
        setFigure(Figure.JobLate, Number(isLate), { task });
        if (ageSeconds !== null) {
            setFigure(Figure.JobAge, ageSeconds, { task });
        }
    }
    setFigure(Figure.ReadAt, Date.now() / 1000);
}

export default async function noteFigures(
    scope: MedusaContainer,
): Promise<void> {
    if (!hasFigures()) {
        return;
    }
    await forNobody(async () => {
        try {
            tell(await readShopFigures(scope));
        } catch (error) {
            captureError(error, { tag: 'job figures' });
            throw error;
        }
    });
}

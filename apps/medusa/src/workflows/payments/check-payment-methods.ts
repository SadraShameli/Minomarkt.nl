import type { MedusaContainer } from '@medusajs/framework/types';
import { PaymentAvailability } from '@minomarkt/emails/lib/alerts';
import { captureError } from '@minomarkt/observability/logger';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { type PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readAvailableMethods } from '~/modules/mollie/client';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readSettings } from '~/modules/system/settings/read';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';

export const CHECK_METHODS = 'check-payment-methods';

const AMOUNTS_CENTS = [500, 2500, 7500] as const;
const CLEAR: PaymentAvailability = { missing: [], unknown: false };

function availabilityOf(
    configured: readonly PayMethod[],
    available: ReadonlyMap<number, ReadonlySet<string>> | null,
    previous: PaymentAvailability,
): PaymentAvailability {
    if (!available || AMOUNTS_CENTS.some((amount) => !available.has(amount))) {
        return { missing: previous.missing, unknown: true };
    }
    const missing = configured
        .toSorted()
        .flatMap((method) =>
            AMOUNTS_CENTS.filter(
                (amount) => !available.get(amount)?.has(method),
            ).map((amountCents) => ({ method, amountCents })),
        );
    return { missing, unknown: false };
}

export async function checkPaymentMethods(
    scope: MedusaContainer,
): Promise<PaymentAvailability> {
    if (readMode() !== ShopMode.Live) {
        return CLEAR;
    }
    const { waysToPay, payMethods } = await readSettings(
        SettingGroup.Ordering,
        { fresh: true },
    );
    if (!waysToPay.includes(WayToPay.Online)) {
        return CLEAR;
    }
    const [last] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { job: CHECK_METHODS, complete: true },
            { order: { started_at: 'DESC' }, take: 1 },
        );
    const previous = last ? PaymentAvailability.parse(last.result) : CLEAR;
    const available = await readAvailableMethods(AMOUNTS_CENTS);
    const current = availabilityOf(payMethods, available, previous);
    const known = previous.missing.filter(({ method }) =>
        payMethods.includes(method),
    );
    const changed = JSON.stringify(known) !== JSON.stringify(current.missing);
    if (previous.unknown === current.unknown && (!changed || current.unknown)) {
        return current;
    }
    if (current.unknown || current.missing.length > 0) {
        const problem = current.unknown
            ? 'Mollie availability check failed'
            : 'Mollie payment methods unavailable';
        captureError(new Error(problem), { tag: 'mollie' });
    }
    const kind = AlertKind.PaymentAvailability;
    const gaps = current.missing
        .map(({ method, amountCents }) => `${method}-${amountCents}`)
        .join('.');
    await raiseAlertAlone(scope).run({
        input: {
            kind,
            subject: {
                type: kind,
                id: last?.id ?? CHECK_METHODS,
                event: current.unknown ? 'unknown' : gaps || 'available',
            },
            values: current,
        },
    });
    return current;
}

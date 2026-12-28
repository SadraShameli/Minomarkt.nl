import 'server-only';

import { dateText, shortDayText } from '@minomarkt/shared/format';
import type {
    Account,
    AccountOverview,
} from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import type { Locale } from '@minomarkt/shared/values/locale';
import { getTranslations } from 'next-intl/server';

import type { AccountTexts } from '~/features/account/account-texts';
import { pickupDayTexts } from '~/features/account/dates';
import { OrderStepToTake } from '~/features/account/orders/order-step';
import {
    aroundCustomer,
    stepToTake,
} from '~/features/account/orders/order-summary';
import { showOrder } from '~/features/account/orders/show-order';
import { pointsGoal } from '~/features/account/points/goal';
import { pointsTileText } from '~/features/account/points/rules';
import { readOwnAccount } from '~/features/account/server/own';
import type { OrderAround } from '~/features/order';
import { unbroken } from '~/lib/unbroken';
import {
    readAccountOverview,
    readAddressIds,
    readSavedDishes,
    readSettings,
} from '~/server/shop';

import type { ShownOverview } from './shown-overview';

function showFirst(
    t: AccountTexts,
    { lastOrders: [latest], nextOrder }: AccountOverview,
    around: OrderAround,
): ShownOverview['first'] {
    const { locale } = around;
    if (nextOrder?.pickup) {
        const order = showOrder(t, nextOrder, around);
        return {
            day: pickupDayTexts(t, { day: nextOrder.pickup.day, locale }),
            heading: '',
            isNext: true,
            order,
            parts: [order.numberText, order.pieces, order.total],
        };
    }
    if (latest === undefined) {
        return null;
    }
    const order = showOrder(t, latest, around);
    const step = stepToTake(latest);
    const pickup = step === OrderStepToTake.Follow ? latest.pickup : null;
    return {
        day:
            pickup &&
            pickupDayTexts(t, { day: pickup.day, locale }, (day) =>
                unbroken(t('overview.pickup', { day })),
            ),
        heading:
            step === OrderStepToTake.Again ? t('overview.again') : order.state,
        isNext: false,
        order,
        parts: [
            order.pickup && pickup
                ? order.pickup.clock
                : t('overview.ordered', {
                      date: dateText(latest.placedAt, locale),
                  }),
            order.total,
        ],
    };
}

function showPoints(
    t: AccountTexts,
    points: Account['points'],
    settings: PointsForSite,
    locale: Locale,
): ShownOverview['tiles']['points'] {
    return (
        points && {
            slices: pointsGoal(points.balance, settings).slices,
            text: pointsTileText(t, points.balance, settings, locale),
            title: t('overview.tiles.points', { count: points.balance }),
        }
    );
}

export async function readShownOverview(): Promise<Refusal | ShownOverview> {
    const [account, addresses, overview, saved, settings, t] =
        await Promise.all([
            readOwnAccount(),
            readAddressIds(),
            readAccountOverview(),
            readSavedDishes(),
            readSettings(),
            getTranslations('account'),
        ]);
    if (isProblem(account)) {
        return account;
    }
    if (isProblem(overview)) {
        return overview;
    }
    if (isProblem(settings)) {
        return settings;
    }
    const around = await aroundCustomer(settings);
    const { locale } = around;

    return {
        first: showFirst(t, overview, around),
        hasClaim: !account.emailConfirmed || (overview.ordersToClaim ?? 0) > 0,
        recent: overview.lastOrders.map((order) => ({
            ...showOrder(t, order, around),
            shortDay: shortDayText(order.placedAt, locale),
        })),
        tiles: {
            addresses: isProblem(addresses)
                ? null
                : t('overview.tiles.addresses', {
                      count: addresses.addresses.length,
                  }),
            points: showPoints(t, account.points, settings.points, locale),
            saved: isProblem(saved)
                ? null
                : t('overview.tiles.saved', { count: saved.dishIds.length }),
        },
    };
}

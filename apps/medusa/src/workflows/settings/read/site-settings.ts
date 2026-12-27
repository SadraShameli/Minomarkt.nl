import type {
    ApplicationMethodDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import {
    ApplicationMethodType,
    ContainerRegistrationKeys,
    Modules,
    PromotionStatus,
} from '@medusajs/framework/utils';
import { toCents } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import { TEST_KEY_PREFIX } from '@minomarkt/shared/mode';
import type { SearchSettings } from '@minomarkt/shared/settings/search';
import type { WelcomeSettings } from '@minomarkt/shared/settings/welcome';
import { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { comingOpening } from '~/modules/system/settings/coming-opening';
import { readKey, readSettings } from '~/modules/system/settings/read';
import {
    isAddressSearchOn,
    isSmsOn,
    readConfirmationWays,
} from '~/modules/system/settings/services-on';
import { readSearchList } from '~/workflows/search/read-search-list';

interface StoredMethod extends Pick<ApplicationMethodDTO, 'type'> {
    readonly value?: number | null;
}

const NO_OFFER = { enabled: false } as const;

function lastDayOf(end: Date): string {
    return dayOf(new Date(end.getTime() - 1));
}

async function readWelcome(
    scope: MedusaContainer,
    { enabled, promotionId }: WelcomeSettings,
): Promise<SiteSettings['welcome']> {
    if (!enabled || promotionId === null) {
        return NO_OFFER;
    }
    const coupons: CouponsService = scope.resolve(COUPONS_MODULE);
    const [[promotion], [rule]] = await Promise.all([
        scope
            .resolve(Modules.PROMOTION)
            .listPromotions(
                { id: [promotionId] },
                { relations: ['application_method', 'campaign'] },
            ),
        coupons.listCouponRules({
            promotion_id: promotionId,
            welcome_offer: true,
        }),
    ]);
    const code = promotion?.code;
    const method: StoredMethod | undefined = promotion?.application_method;
    const value = method?.value;
    if (
        !code ||
        !rule ||
        value === undefined ||
        value === null ||
        promotion.status !== PromotionStatus.ACTIVE
    ) {
        return NO_OFFER;
    }
    const { starts_at: startsAt, ends_at: endsAt } = promotion.campaign ?? {};
    const now = new Date();
    const end = endsAt ? new Date(endsAt) : null;
    if ((startsAt && new Date(startsAt) > now) || (end && end <= now)) {
        return NO_OFFER;
    }
    const isPercentage = method?.type === ApplicationMethodType.PERCENTAGE;
    const hundredths = toCents(value);
    return {
        enabled: true,
        code,
        minimumCents: rule.minimum_cents,
        percentHundredths: isPercentage ? hundredths : null,
        amountCents: isPercentage ? null : hundredths,
        endsOn: end ? lastDayOf(end) : null,
    };
}

async function readListName(
    scope: MedusaContainer,
    { enabled }: SearchSettings,
): Promise<string | null> {
    if (!enabled) {
        return null;
    }
    try {
        return (await readSearchList(scope)) ?? null;
    } catch (error) {
        scope
            .resolve(ContainerRegistrationKeys.LOGGER)
            .error(
                'The name of the search list cannot be read.',
                error instanceof Error ? error : undefined,
            );
        return null;
    }
}

export async function readSiteSettings(
    scope: MedusaContainer,
): Promise<SiteSettings> {
    const now = { fresh: true };
    const [
        company,
        hours,
        restaurant,
        pickup,
        points,
        ordering,
        welcome,
        reviews,
        newsletter,
        messages,
        google,
        search,
        errors,
        keys,
        mapsKey,
        mollieKey,
        addressSearch,
        sms,
        confirmation,
    ] = await Promise.all([
        readSettings(SettingGroup.Company, now),
        readSettings(SettingGroup.Hours, now),
        readSettings(SettingGroup.Restaurant, now),
        readSettings(SettingGroup.Pickup, now),
        readSettings(SettingGroup.Points, now),
        readSettings(SettingGroup.Ordering, now),
        readSettings(SettingGroup.Welcome, now),
        readSettings(SettingGroup.Reviews, now),
        readSettings(SettingGroup.Newsletter, now),
        readSettings(SettingGroup.Messages, now),
        readSettings(SettingGroup.Google, now),
        readSettings(SettingGroup.Search, now),
        readSettings(SettingGroup.Errors, now),
        readSettings(SettingGroup.Keys, now),
        readKey(SettingGroup.Keys, 'googleMapsKey'),
        readKey(SettingGroup.Keys, 'mollieKey'),
        isAddressSearchOn(),
        isSmsOn(now),
        readConfirmationWays(now),
    ]);
    const [offer, listName] = await Promise.all([
        readWelcome(scope, welcome),
        readListName(scope, search),
    ]);
    return SiteSettings.parse({
        company,
        hours,
        restaurant,
        pickup,
        points,
        ordering: { ...ordering, reopensAt: comingOpening(ordering) },
        welcome: offer,
        reviews,
        newsletter,
        messages: {
            ...confirmation,
            stockAlertConfirm: messages.kinds[MessageKind.StockAlertConfirm],
        },
        google,
        search: { ...search, listName },
        errors: {
            ...errors,
            browserDsn: errors.enabled
                ? errors.browserDsn || errors.serverDsn
                : '',
        },
        keys: {
            ...keys,
            googleMapsKey: mapsKey.ok ? mapsKey.value : '',
            mollieTestMode:
                mollieKey.ok && mollieKey.value.startsWith(TEST_KEY_PREFIX),
        },
        services: { addressSearch, sms },
    });
}

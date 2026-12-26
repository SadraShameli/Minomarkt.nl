import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, PromotionStatus } from '@medusajs/framework/utils';
import { readMode, type ShopMode } from '@minomarkt/shared/mode';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '../../../environment.ts';
import { COUPONS_MODULE } from '../../../modules/coupons/index.ts';
import type { CouponsService } from '../../../modules/coupons/service.ts';
import { readKey } from '../../../modules/system/settings/read.ts';

const LIVE_KEY_PREFIX = 'live_';
const BREVO_PATH = '/wp-json/mino/v1/newsletter/brevo';

export const MollieKey = {
    Live: 'live',
    Test: 'test',
} as const;

export type MollieKey = (typeof MollieKey)[keyof typeof MollieKey];

export interface WelcomeCoupon {
    readonly code: string;
    readonly id: string;
}

export interface OwnerFacts {
    readonly brevoAddress: string | null;
    readonly mode: ShopMode;
    readonly mollieKey: MollieKey | null;
    readonly welcomeCoupons: readonly WelcomeCoupon[];
}

async function readMollieKey(): Promise<MollieKey | null> {
    const key = await readKey(SettingGroup.Keys, 'mollieKey');
    if (!key.ok) {
        return null;
    }
    return key.value.startsWith(LIVE_KEY_PREFIX)
        ? MollieKey.Live
        : MollieKey.Test;
}

async function readBrevoAddress(): Promise<string | null> {
    const secret = await readKey(SettingGroup.Newsletter, 'webhookSecret');
    if (!secret.ok) {
        return null;
    }
    const address = new URL(BREVO_PATH, readEnvironment().SITE_ADDRESS);
    address.searchParams.set('token', secret.value);
    return address.href;
}

async function readWelcomeCoupons(
    scope: MedusaContainer,
): Promise<WelcomeCoupon[]> {
    const rules = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponRules(
            { welcome_offer: true },
            { select: ['promotion_id'], take: null },
        );
    if (rules.length === 0) {
        return [];
    }
    const promotions = await scope.resolve(Modules.PROMOTION).listPromotions(
        {
            id: rules.map(({ promotion_id }) => promotion_id),
            status: [PromotionStatus.ACTIVE],
        },
        { select: ['id', 'code'], take: rules.length },
    );
    return promotions.flatMap(({ code, id }) => (code ? [{ code, id }] : []));
}

export async function readOwnerFacts(
    scope: MedusaContainer,
    group: SettingGroup,
): Promise<OwnerFacts> {
    return {
        brevoAddress:
            group === SettingGroup.Newsletter ? await readBrevoAddress() : null,
        mode: readMode(),
        mollieKey: group === SettingGroup.Keys ? await readMollieKey() : null,
        welcomeCoupons:
            group === SettingGroup.Welcome
                ? await readWelcomeCoupons(scope)
                : [],
    };
}

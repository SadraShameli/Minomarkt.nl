import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, PromotionStatus } from '@medusajs/framework/utils';
import { CHAT_MESSAGES, MESSAGES } from '@minomarkt/emails';
import { readMode, type ShopMode } from '@minomarkt/shared/mode';
import {
    AlertKind,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '~/environment';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { readKey } from '~/modules/system/settings/read';
import { isSmsOn } from '~/modules/system/settings/services-on';
import {
    hasOwnSwitch,
    ON_THE_CARD,
} from '~/workflows/messages/message-switches';

const LIVE_KEY_PREFIX = 'live_';
const BREVO_PATH = '/api/webhooks/brevo';

const MollieKey = {
    Live: 'live',
    Test: 'test',
} as const;

export type MollieKey = (typeof MollieKey)[keyof typeof MollieKey];

export interface WelcomeCoupon {
    readonly code: string;
    readonly id: string;
}

export interface MessageSwitch {
    readonly group: string | null;
    readonly kind: string;
    readonly label: string;
}

export interface OwnerFacts {
    readonly alertSwitches: readonly MessageSwitch[];
    readonly brevoAddress: string | null;
    readonly messageSwitches: readonly MessageSwitch[];
    readonly mode: ShopMode;
    readonly mollieKey: MollieKey | null;
    readonly siteAddress: string;
    readonly waitingMailbox: string | null;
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

async function readWaitingMailbox(
    scope: MedusaContainer,
): Promise<string | null> {
    const [link] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listOneTimeLinks(
            { kind: LinkKind.ShopMailbox },
            { order: { created_at: 'DESC', id: 'DESC' }, take: 1 },
        );
    const isOpen =
        link?.used_at === null &&
        (link.expires_at === null || new Date(link.expires_at) > new Date());
    return isOpen ? link.target : null;
}

const ABOUT_SMS: ReadonlySet<string> = new Set([
    AlertKind.SmsFailed,
    MessageKind.ShopSmsFailed,
]);

async function readSwitches() {
    const alerts: readonly string[] = Object.values(AlertKind);
    const staffLog = CHAT_MESSAGES.find(MessageKind.StaffLog);
    const hasSms = await isSmsOn({ fresh: true });
    const isShown = (kind: string): boolean => hasSms || !ABOUT_SMS.has(kind);
    return {
        alertSwitches: CHAT_MESSAGES.entries
            .filter(
                ({ kind }) =>
                    alerts.includes(kind) &&
                    !ON_THE_CARD.has(kind) &&
                    isShown(kind),
            )
            .map(({ kind, label }) => ({ group: null, kind, label })),
        messageSwitches: [
            ...MESSAGES.entries
                .filter(
                    ({ channel, kind }) =>
                        hasOwnSwitch(kind) &&
                        isShown(kind) &&
                        (hasSms || channel !== MessageChannel.Sms),
                )
                .map(({ group, kind, label }) => ({ group, kind, label })),
            { group: 'Telegram', kind: staffLog.kind, label: staffLog.label },
        ],
    };
}

export async function readOwnerFacts(
    scope: MedusaContainer,
    group: SettingGroup,
): Promise<OwnerFacts> {
    const isMessages = group === SettingGroup.Messages;
    return {
        ...(isMessages
            ? await readSwitches()
            : { alertSwitches: [], messageSwitches: [] }),
        brevoAddress:
            group === SettingGroup.Newsletter ? await readBrevoAddress() : null,
        mode: readMode(),
        mollieKey: group === SettingGroup.Keys ? await readMollieKey() : null,
        siteAddress: readEnvironment().SITE_ADDRESS,
        waitingMailbox: isMessages ? await readWaitingMailbox(scope) : null,
        welcomeCoupons:
            group === SettingGroup.Welcome
                ? await readWelcomeCoupons(scope)
                : [],
    };
}

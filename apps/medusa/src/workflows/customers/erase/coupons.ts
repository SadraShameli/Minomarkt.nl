import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';
import { textOrNull } from '~/lib/text-or-null';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { encryptText } from '~/modules/system/settings/cipher';
import { readAllowedEmails } from '~/workflows/cart/stored-coupons';

import { keysOf } from './people';
import {
    done,
    lines,
    momentText,
    part,
    type PersonData,
    type PersonSource,
    PersonSourceName,
} from './source';

const ERASED_ADDRESS = 'gewist adres';

function couponsOf(scope: MedusaContainer): CouponsService {
    return scope.resolve<CouponsService>(COUPONS_MODULE);
}

async function findRules(scope: MedusaContainer, { emails }: PersonData) {
    const rules = await couponsOf(scope).listCouponRules({}, { take: null });
    return rules.filter(
        ({ allowed_emails: allowed, note }) =>
            readAllowedEmails(allowed).some((entry) =>
                emails.includes(entry),
            ) || emails.some((email) => note?.toLowerCase().includes(email)),
    );
}

function withoutAddresses(text: string, emails: readonly string[]): string {
    return emails.reduce((left, email) => {
        const parts: string[] = [];
        let rest = left;
        let place = rest.toLowerCase().indexOf(email);
        while (place >= 0) {
            parts.push(rest.slice(0, place), ERASED_ADDRESS);
            rest = rest.slice(place + email.length);
            place = rest.toLowerCase().indexOf(email);
        }
        return [...parts, rest].join('');
    }, text);
}

async function eraseRule(
    scope: MedusaContainer,
    promotionId: string,
    { emails }: PersonData,
): Promise<void> {
    const coupons = couponsOf(scope);
    const [rule] = await coupons.listCouponRules(
        { promotion_id: promotionId },
        { take: 1 },
    );
    if (!rule) {
        return;
    }
    const entries = readAllowedEmails(rule.allowed_emails).map((entry) =>
        emails.includes(entry)
            ? (personKeys({ email: entry }).emailKey ?? entry)
            : entry,
    );
    await coupons.updateCouponRules({
        allowed_emails:
            entries.length === 0
                ? null
                : encryptText([...new Set(entries)].join('\n')),
        id: rule.id,
        note: rule.note === null ? null : withoutAddresses(rule.note, emails),
    });
}

async function readCodes(
    scope: MedusaContainer,
    promotionIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const promotions = await scope
        .resolve(Modules.PROMOTION)
        .listPromotions(
            { id: [...new Set(promotionIds)] },
            { select: ['id', 'code'], take: null },
        );
    return new Map(promotions.map(({ code, id }) => [id, code ?? '']));
}

export const coupons: PersonSource = {
    erase: async (scope, person) => {
        const rules = await findRules(scope, person);
        for (const { promotion_id: promotionId } of rules) {
            await underSmallLock(scope, SmallLock.coupon(promotionId), () =>
                eraseRule(scope, promotionId, person),
            );
        }
        await couponsOf(scope).updateCouponUses({
            data: { customer_id: null },
            selector: { customer_id: [...person.customerIds] },
        });
        return done(rules.length);
    },
    export: async (scope, person, words) => {
        const { t } = words;
        const { emailKeys, phoneKeys } = keysOf(person);
        const [rules, uses] = await Promise.all([
            findRules(scope, person),
            couponsOf(scope).listCouponUses(
                {
                    $or: [
                        { customer_id: [...person.customerIds] },
                        { email_key: emailKeys },
                        { phone_key: phoneKeys },
                    ],
                },
                { order: { created_at: 'DESC' }, take: null },
            ),
        ]);
        const onlyForYou = rules.filter(({ allowed_emails: allowed }) =>
            readAllowedEmails(allowed).some((entry) =>
                person.emails.includes(entry),
            ),
        );
        const codes = await readCodes(
            scope,
            [...onlyForYou, ...uses].map((row) => row.promotion_id),
        );
        const nameOf = (promotionId: string) =>
            textOrNull(codes.get(promotionId)) ?? t('file.titles.oldCoupon');
        return [
            ...part(
                t('file.titles.usedCoupons'),
                uses.map((use) => ({
                    lines: lines(words, {
                        usedOn: momentText(words, use.created_at),
                    }),
                    title: nameOf(use.promotion_id),
                })),
            ),
            ...part(
                t('file.titles.couponsForYou'),
                onlyForYou.map((rule) => ({
                    lines: [],
                    title: nameOf(rule.promotion_id),
                })),
            ),
        ];
    },
    name: PersonSourceName.Coupons,
    tables: ['coupon_rule', 'coupon_use'],
};

import {
    ActionCode,
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import { code, type Line } from '@minomarkt/emails/chat/markup';
import { ButtonText, shortDayText, Sign } from '@minomarkt/emails/chat/texts';
import { amountText } from '@minomarkt/shared/amounts';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readProblem } from '~/lib/problem';
import { CouponWork } from '~/workflows/customers/coupon-input';
import { CouponState } from '~/workflows/customers/coupon-state';
import {
    type CouponForStaff,
    CouponQuestion,
    COUPONS_PER_PAGE,
    readCoupon,
    readCoupons,
} from '~/workflows/customers/read/coupons';
import { startChangingCoupon } from '~/workflows/customers/start-coupon';

import { HOME_BUTTON } from '../answer.ts';
import { resultScreen, showQuestion } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { type ListPlace, readPlace, subjectIn, toList } from '../list-place.ts';
import { toScreen } from '../order-list.ts';
import { readPage } from '../pages.ts';
import type { Pressed, TelegramPart } from '../part.ts';
import type { PageOf, Screen, ScreenButton } from '../screen.ts';

const ONLY_ACTIVE = 'active';
const BETWEEN = ' · ';

export const STATE_TEXTS = {
    [CouponState.Active]: 'Actief',
    [CouponState.Planned]: 'Begint later',
    [CouponState.Expired]: 'Verlopen',
    [CouponState.LimitReached]: 'Gebruikslimiet bereikt',
    [CouponState.Off]: 'Uitgeschakeld',
} as const satisfies Readonly<Record<CouponState, string>>;

const CAN_STOP: ReadonlySet<CouponState> = new Set([
    CouponState.Active,
    CouponState.LimitReached,
    CouponState.Planned,
]);

export const COUPONS_BUTTON = toScreen(
    ScreenCode.Coupons,
    '‹ Terug naar kortingscodes',
);

const NEW_COUPON: ScreenButton = {
    data: writeButton({ code: ActionCode.CouponMake, kind: ButtonKind.Action }),
    style: 'primary',
    text: `${Sign.Add} Nieuwe kortingscode`,
};

function signOf({ state }: CouponForStaff): Sign {
    return state === CouponState.Active ? Sign.Coupon : Sign.Off;
}

function usedText({
    coupon: {
        conditions: { timesInTotal },
    },
    used,
}: CouponForStaff): string {
    return timesInTotal === null
        ? `${used}× gebruikt`
        : `${used} van ${timesInTotal}× gebruikt`;
}

function couponLine(found: CouponForStaff): Line {
    const {
        coupon: {
            code: name,
            conditions: { minimumCents },
            endsOn,
        },
        discount,
        madeAt,
        state,
    } = found;
    const parts = [
        discount,
        usedText(found),
        `Aangemaakt op ${shortDayText(dayOf(new Date(madeAt)))}`,
        ...(endsOn === null
            ? []
            : [`Geldig tot en met ${shortDayText(endsOn)}`]),
        ...(minimumCents === null
            ? []
            : [`Minimale besteding ${amountText(minimumCents)}`]),
        STATE_TEXTS[state],
    ];
    return [
        `${signOf(found)} `,
        code(name),
        `${BETWEEN}${parts.join(BETWEEN)}`,
    ];
}

export function couponsScreen(
    { items, page, total }: PageOf<CouponForStaff>,
    onlyActive: boolean,
): Screen {
    const subject = onlyActive ? ONLY_ACTIVE : '';
    return {
        back: [
            toScreen(ScreenCode.Admin, ButtonText.Back),
            toScreen(
                ScreenCode.Coupons,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subject,
                page,
            ),
            HOME_BUTTON,
        ],
        isPrivate: true,
        isProtected: false,
        items: items.map((found) =>
            toScreen(
                ScreenCode.Coupon,
                `${signOf(found)} ${found.coupon.code}`,
                subjectIn(found.id, {
                    code: ScreenCode.Coupons,
                    page,
                    subject,
                }),
                page,
            ),
        ),
        pages: { code: ScreenCode.Coupons, page, subject, total },
        rows: [
            [
                onlyActive
                    ? toScreen(ScreenCode.Coupons, 'Toon alle codes')
                    : toScreen(
                          ScreenCode.Coupons,
                          'Toon actieve codes',
                          ONLY_ACTIVE,
                      ),
            ],
            [NEW_COUPON],
        ],
        sections: [
            {
                heading: onlyActive ? 'Actieve codes' : 'Alle codes',
                lines:
                    items.length > 0
                        ? items.map(couponLine)
                        : [
                              onlyActive
                                  ? `${Sign.Coupon} Er zijn geen actieve kortingscodes.`
                                  : `${Sign.Coupon} Er zijn nog geen kortingscodes.`,
                          ],
            },
        ],
        sign: Sign.Coupon,
        title: 'Kortingscodes',
    };
}

export function couponScreen(
    found: CouponForStaff,
    place: ListPlace | null = null,
): Screen {
    const { conditions, coupon, id, isWelcomeNow, state } = found;
    const canStop = CAN_STOP.has(state) && !isWelcomeNow && !coupon.isWelcome;
    return {
        back: [
            place === null ? COUPONS_BUTTON : toList(place),
            toScreen(
                ScreenCode.Coupon,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
                subjectIn(id, place),
                place?.page,
            ),
        ],
        isPrivate: true,
        isProtected: coupon.conditions.allowedEmails.length > 0,
        rows: [
            [
                { copy: coupon.code, text: `${Sign.Copy} Kopieer code` },
                ...(canStop
                    ? [
                          {
                              data: writeButton({
                                  code: ActionCode.CouponStop,
                                  kind: ButtonKind.Action,
                                  subject: id,
                              }),
                              text: 'Schakel uit',
                          },
                      ]
                    : []),
            ],
        ],
        sections: [
            { lines: [couponLine(found)] },
            {
                heading: 'Voorwaarden',
                lines:
                    conditions.length > 0
                        ? conditions
                        : ['Deze code heeft geen voorwaarden.'],
            },
            ...(isWelcomeNow || coupon.isWelcome
                ? [
                      {
                          lines: [
                              'Dit is de welkomstcode. Zet die uit bij ‘Instellingen’.',
                          ],
                      },
                  ]
                : []),
            ...(coupon.note === ''
                ? []
                : [{ lines: [`${Sign.Note} ${coupon.note}`] }]),
        ],
        sign: Sign.Coupon,
        title: 'Kortingscode',
    };
}

export async function showCoupons(
    { shop: { scope } }: ShopContext,
    { page, subject }: Pressed,
): Promise<Screen> {
    const onlyActive = subject === ONLY_ACTIVE;
    const found = await readPage(page, COUPONS_PER_PAGE, async (turn) => {
        const { coupons, total } = await readCoupons(
            scope,
            CouponQuestion.parse({
                page: turn,
                state: onlyActive ? CouponState.Active : null,
            }),
        );
        return { items: coupons, total };
    });
    return couponsScreen(found, onlyActive);
}

async function showCoupon(
    { shop: { scope } }: ShopContext,
    pressed: Pressed,
): Promise<Screen> {
    const { id, place } = readPlace(pressed);
    try {
        return couponScreen(await readCoupon(scope, id), place);
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return resultScreen(
            'Deze kortingscode is niet beschikbaar.',
            COUPONS_BUTTON,
        );
    }
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.CouponStop,
            afterConfirming: {
                confirm: async (
                    { shop: { person, scope } },
                    confirmation,
                    subject,
                ) => {
                    await startChangingCoupon(
                        scope,
                        { channel: Channel.Telegram, person },
                        subject ?? '',
                        { confirmation },
                    );
                    return resultScreen(
                        'De kortingscode is uitgeschakeld.',
                        COUPONS_BUTTON,
                    );
                },
            },
            code: ActionCode.CouponStop,
            start: ({ shop: { person, scope } }, { subject }) =>
                showQuestion(
                    () =>
                        startChangingCoupon(
                            scope,
                            { channel: Channel.Telegram, person },
                            subject,
                            { work: CouponWork.Stop },
                        ),
                    {
                        action: StaffAction.CouponStop,
                        code: ActionCode.CouponStop,
                        look: {
                            no: '‹ Nee, terug',
                            title: 'Wil je deze kortingscode uitschakelen?',
                            yes: 'Ja, schakel uit',
                        },
                    },
                ),
        },
    ],
    screens: [
        { code: ScreenCode.Coupons, open: showCoupons, role: Role.Owner },
        { code: ScreenCode.Coupon, open: showCoupon, role: Role.Owner },
    ],
};

export default part;

import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { startMakingCoupon } from '../../workflows/customers/start-coupon.ts';
import { resultScreen } from '../confirm.ts';
import { openForm } from '../forms/base.ts';
import { couponForm } from '../forms/coupon.ts';
import { wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import { COUPONS_BUTTON, showCoupons } from '../screens/coupon.ts';

const NEW = 'nieuw';

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.CouponMake,
            afterConfirming: {
                confirm: async (
                    { shop: { person, scope } },
                    confirmation,
                ) => {
                    await startMakingCoupon(
                        scope,
                        { channel: Channel.Telegram, person },
                        { confirmation },
                    );
                    return resultScreen(
                        'De kortingscode is gemaakt. Andere voorwaarden stel je in op de pagina ‘Kortingscodes’.',
                        COUPONS_BUTTON,
                    );
                },
            },
            code: ActionCode.CouponMake,
            start: (context) => openForm(context, couponForm),
        },
    ],
    command: {
        name: 'coupon',
        open: (context) =>
            wordsOf(context).toLowerCase() === NEW
                ? openForm(context, couponForm)
                : showCoupons(context, { page: 1, subject: '' }),
        screen: ScreenCode.Coupons,
    },
    forms: [couponForm],
};

export default part;

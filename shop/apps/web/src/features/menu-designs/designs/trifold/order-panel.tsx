import { DrinksBox } from '~/features/menu-designs/kit/drinks';
import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import { KitIcon, KitIconName } from '~/features/menu-designs/kit/icons';
import { OpeningHours } from '~/features/menu-designs/kit/opening-hours';
import { QrCode } from '~/features/menu-designs/kit/qr-code';
import type { Business } from '~/features/menu-designs/menu/business';
import { word } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

import type { TrifoldValues } from './inside-layout';
import { PANEL, TITLE, type TrifoldSideProps } from './trifold-sheet';

const STARS = [1, 2, 3, 4, 5];
const LABEL = 'text-[12px] font-bold text-kit-heading';

interface OrderPartProps {
    readonly business: Business;
    readonly values: TrifoldValues;
}

function ContactList({ business, values }: OrderPartProps) {
    const { addressLine, email, locality, phone, siteHost } = business;
    const lines = [
        {
            icon: KitIconName.Pin,
            label: word('pickup_or_visit'),
            note: [locality, values.trifold_address_note]
                .filter((part) => part !== '')
                .join(' · '),
            value: addressLine,
        },
        {
            icon: KitIconName.Phone,
            label: word('call'),
            note: '',
            value: phone,
        },
        {
            icon: KitIconName.Pickup,
            label: word('order_online'),
            note: email,
            value: siteHost,
        },
    ].filter(({ value }) => value !== '');

    return (
        <ul className="flex flex-col gap-[14px]">
            {lines.map(({ icon, label, note, value }) => (
                <li
                    className="flex items-start gap-[12px] text-pretty"
                    key={icon}
                >
                    <span className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-[50%] bg-kit-panel-raised text-primary-300">
                        <KitIcon className="size-[15px]" name={icon} />
                    </span>
                    <span className="flex flex-col gap-px">
                        <span className={LABEL}>{label}</span>
                        <span className="text-[15px] leading-[1.35] font-semibold text-white">
                            {value}
                        </span>
                        {note !== '' && (
                            <span className="text-[13px] leading-[1.35] font-medium text-kit-quiet">
                                {note}
                            </span>
                        )}
                    </span>
                </li>
            ))}
        </ul>
    );
}

function DeliveryCard({
    business: { deliveryUrl },
    values: {
        trifold_qr_label: label,
        trifold_qr_note: note,
        trifold_qr_rating: rating,
        trifold_qr_title: title,
    },
}: OrderPartProps) {
    if (deliveryUrl === '') {
        return null;
    }

    return (
        <div className="flex items-center gap-[16px] rounded-[16px] bg-kit-panel-raised p-[14px]">
            <span className="inline-flex size-[92px] shrink-0 rounded-[10px] bg-white p-[8px] text-primary-950">
                <QrCode address={deliveryUrl} />
            </span>
            <span className="flex min-w-0 flex-col gap-[5px]">
                <span className={LABEL}>{label}</span>
                <span className="text-[15px] leading-[1.25] font-bold text-white">
                    {title}
                </span>
                {rating !== '' && (
                    <span className="flex items-center gap-[6px] text-[12px] font-semibold whitespace-nowrap text-kit-quiet">
                        <span className="inline-flex gap-px text-primary-300">
                            {STARS.map((star) => (
                                <KitIcon
                                    className="size-[11px]"
                                    key={star}
                                    name={KitIconName.Star}
                                />
                            ))}
                        </span>
                        {rating}
                    </span>
                )}
                {note !== '' && (
                    <span className="text-[12px] leading-[1.35] font-medium text-kit-quiet">
                        {note}
                    </span>
                )}
            </span>
        </div>
    );
}

export function OrderPanel({ layout, menu, values }: TrifoldSideProps) {
    const { business } = menu;

    return (
        <section
            className={cn(
                PANEL,
                'gap-[18px] bg-kit-panel px-[32px] pt-[40px] pb-[32px] text-kit-ink',
            )}
            data-fit-own
            data-kit-panel
        >
            <div className="flex items-start justify-between gap-[16px]">
                <h2 className={cn('text-[40px]', TITLE)}>
                    {values.trifold_order_title}
                </h2>
                <HalalSeal className="size-[68px]" />
            </div>
            <ContactList business={business} values={values} />
            <DeliveryCard business={business} values={values} />
            <OpeningHours groups={business.openingGroups} />
            {layout.shortLists.map((id) => (
                <DrinksBox
                    className="mt-auto bg-kit-panel-raised"
                    items={menu.items([id], layout.boxedDishes)}
                    key={id}
                    title={menu.firstName([id])}
                />
            ))}
        </section>
    );
}

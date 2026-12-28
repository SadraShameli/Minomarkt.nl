import { useTranslations } from 'next-intl';

import { DrinksBox } from '~/features/menu-designs/kit/drinks';
import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import { KitIcon, KitIconName } from '~/features/menu-designs/kit/icons';
import { OpeningHours } from '~/features/menu-designs/kit/opening-hours';
import { QrCode } from '~/features/menu-designs/kit/qr-code';
import type { Business } from '~/features/menu-designs/menu/business';
import { withDots } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

import type { TrifoldValues } from './inside-layout';
import { PANEL, TITLE, type TrifoldSideProps } from './trifold-sheet';

const STARS = [1, 2, 3, 4, 5];
const LABEL =
    'text-[length:calc(12px*var(--kit-letter-fit,1))] font-bold text-kit-heading';

interface OrderPartProps {
    readonly business: Business;
    readonly values: TrifoldValues;
}

function ContactList({ business, values }: OrderPartProps) {
    const t = useTranslations('menuSheets');
    const { addressLine, email, locality, phone, siteHost } = business;
    const lines = [
        {
            icon: KitIconName.Pin,
            label: t('pickupOrVisit'),
            note: withDots([locality, values.trifold_address_note]),
            value: addressLine,
        },
        {
            icon: KitIconName.Phone,
            label: t('call'),
            note: '',
            value: phone,
        },
        {
            icon: KitIconName.Pickup,
            label: t('orderOnline'),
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
                    <span className="bg-kit-panel-raised inline-flex size-[30px] shrink-0 items-center justify-center rounded-[50%] text-primary-300">
                        <KitIcon className="size-[15px]" name={icon} />
                    </span>
                    <span className="flex flex-col gap-px">
                        <span className={LABEL}>{label}</span>
                        <span className="text-[length:calc(15px*var(--kit-letter-fit,1))] leading-[1.35] font-semibold text-white">
                            {value}
                        </span>
                        {note !== '' && (
                            <span className="text-kit-quiet text-[length:calc(13px*var(--kit-letter-fit,1))] leading-[1.35] font-medium">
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
        <div className="bg-kit-panel-raised flex items-center gap-[16px] rounded-[16px] p-[14px]">
            <span className="inline-flex size-[92px] shrink-0 rounded-[10px] bg-white p-[8px] text-primary-950">
                <QrCode address={deliveryUrl} />
            </span>
            <span className="flex min-w-0 flex-col gap-[5px]">
                <span className={LABEL}>{label}</span>
                <span className="text-[length:calc(15px*var(--kit-letter-fit,1))] leading-[1.25] font-bold text-white">
                    {title}
                </span>
                {rating !== '' && (
                    <span className="text-kit-quiet flex items-center gap-[6px] text-[length:calc(12px*var(--kit-letter-fit,1))] font-semibold whitespace-nowrap">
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
                    <span className="text-kit-quiet text-[length:calc(12px*var(--kit-letter-fit,1))] leading-[1.35] font-medium">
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
                'bg-kit-panel text-kit-ink gap-[calc(18px*var(--kit-fit,1))] px-[32px] pt-[40px] pb-[32px]',
            )}
            data-fit-own
            data-kit-panel
        >
            <div className="flex items-start justify-between gap-[16px]">
                <h2
                    className={cn(
                        'min-w-0 text-[length:calc(40px*var(--kit-title-fit,1))]',
                        TITLE,
                    )}
                    data-fit-title
                >
                    {values.trifold_order_title}
                </h2>
                <HalalSeal className="size-[68px]" />
            </div>
            <ContactList business={business} values={values} />
            <DeliveryCard business={business} values={values} />
            <OpeningHours groups={business.openingGroups} />
            {layout.shortLists.map((id) => (
                <DrinksBox
                    className="bg-kit-panel-raised mt-auto"
                    items={menu.items([id], layout.boxedDishes)}
                    key={id}
                    title={menu.firstName([id])}
                />
            ))}
        </section>
    );
}

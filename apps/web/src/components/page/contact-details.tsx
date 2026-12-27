import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { useTranslations } from 'next-intl';

import { PlainLink } from '~/components/page/plain-link';
import { Item } from '~/components/ui/item';
import type { Translator } from '~/lib/i18n/translator';
import { phoneText } from '~/lib/phone-text';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

export const ContactPart = {
    Address: 'address',
    Email: 'email',
    Phone: 'phone',
    Registration: 'registration',
} as const;

export type ContactPart = (typeof ContactPart)[keyof typeof ContactPart];

type Company = Pick<
    CompanyForSite,
    'address' | 'email' | 'kvk' | 'phone' | 'vat'
>;

interface Detail {
    readonly address?: string;
    readonly isLeftToRight?: boolean;
    readonly isWide?: boolean;
    readonly label: string;
    readonly lines: readonly string[];
}

const USUAL_PARTS: readonly ContactPart[] = [
    ContactPart.Address,
    ContactPart.Phone,
    ContactPart.Email,
];

export function phoneInGroups(phone: string): string {
    return unbroken(phoneText(phone));
}

function detailsOf(
    { address, email, kvk, phone, vat }: Company,
    parts: readonly ContactPart[],
    t: Translator<'common.contact'>,
): Detail[] {
    const { city, postcode, street } = address;
    const known: Readonly<Record<ContactPart, readonly Detail[]>> = {
        [ContactPart.Address]: [
            {
                label: t('address'),
                lines: [unbroken(street), `${postcode} ${city}`],
            },
        ],
        [ContactPart.Email]: [
            {
                address: email && `mailto:${email}`,
                isLeftToRight: true,
                isWide: true,
                label: t('email'),
                lines: [email],
            },
        ],
        [ContactPart.Phone]: [
            {
                address: phone && `tel:${phone}`,
                isLeftToRight: true,
                label: t('phone'),
                lines: [phoneInGroups(phone)],
            },
        ],
        [ContactPart.Registration]: [
            { label: t('registration'), lines: [kvk] },
            { label: t('vat'), lines: [vat] },
        ],
    };

    return parts
        .flatMap((part) => known[part])
        .map((detail) => ({
            ...detail,
            lines: detail.lines.filter((line) => line.trim() !== ''),
        }))
        .filter(({ lines }) => lines.length > 0);
}

export function ContactDetails({
    className,
    company,
    parts = USUAL_PARTS,
}: {
    readonly className?: string;
    readonly company: Company;
    readonly parts?: readonly ContactPart[];
}) {
    const t = useTranslations('common.contact');
    const details = detailsOf(company, parts, t);
    if (details.length === 0) {
        return null;
    }

    return (
        <dl
            className={cn(
                'grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-x-3.5 gap-y-3 text-[16px] desktop:grid-cols-[repeat(2,max-content)] desktop:gap-x-14 desktop:gap-y-5 desktop:text-[19px] narrow:gap-x-8 narrow:gap-y-4 narrow:text-[16px] large-text:grid-cols-1',
                className,
            )}
        >
            {details.map(({ address, isLeftToRight, isWide, label, lines }) => (
                <Item
                    className={cn(
                        'block rounded-none p-0',
                        isWide && 'max-desktop:col-span-full',
                    )}
                    key={label}
                >
                    <dt className="text-16-17 font-semibold text-primary-800 narrow:text-[16px]">
                        {label}
                    </dt>
                    <dd className="wrap-anywhere">
                        {address ? (
                            <PlainLink
                                className="my-[calc((1.45em-44px)/2)] flex min-h-touch w-fit items-center font-bold"
                                href={address}
                            >
                                <span
                                    className="link-line"
                                    dir={isLeftToRight ? 'ltr' : undefined}
                                >
                                    {lines[0]}
                                </span>
                            </PlainLink>
                        ) : (
                            lines.map((line) => (
                                <span className="block" key={line}>
                                    {line}
                                </span>
                            ))
                        )}
                    </dd>
                </Item>
            ))}
        </dl>
    );
}

import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';

import { Icon, IconName } from '~/components/icons';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';

export type Seller = Pick<
    CompanyForSite,
    'address' | 'email' | 'kvk' | 'legalName' | 'phone' | 'vat'
>;

export function sellerOf({
    address,
    email,
    kvk,
    legalName,
    phone,
    vat,
}: CompanyForSite): Seller {
    return { address, email, kvk, legalName, phone, vat };
}

function rowsOf({ address, email, kvk, legalName, phone, vat }: Seller) {
    const town = [address.postcode, address.city].filter(Boolean).join(' ');
    return [
        { label: 'Naam', value: legalName },
        {
            label: 'Adres',
            value: [address.street, town].filter(Boolean).join(', '),
        },
        { label: 'Telefoon', value: phone },
        { label: 'E-mailadres', value: email },
        { label: 'KvK-nummer', value: kvk },
        { label: 'Btw-nummer', value: vat },
    ].filter(({ value }) => value.trim() !== '');
}

export function SellerDetails({ seller }: { readonly seller: Seller }) {
    const rows = rowsOf(seller);
    return rows.length === 0 ? null : (
        <Collapsible className="mt-space-14">
            <CollapsibleTrigger className="group/seller flex min-h-touch items-center gap-2 font-bold">
                Gegevens van de verkoper
                <Icon
                    className="size-size-18 transition-[rotate] group-aria-expanded/seller:rotate-45"
                    name={IconName.Plus}
                />
            </CollapsibleTrigger>
            <CollapsibleContent>
                <dl className="grid gap-1.5 pt-1">
                    {rows.map(({ label, value }) => (
                        <div
                            className="flex flex-wrap gap-x-2"
                            key={label}
                        >
                            <dt>{label}:</dt>
                            <dd className="font-bold wrap-anywhere">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </CollapsibleContent>
        </Collapsible>
    );
}

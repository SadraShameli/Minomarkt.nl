import type { Photo as PhotoView } from '@minomarkt/shared/shapes/catalogue';

import { SLOTS } from '~/app/(site)/slots';
import { Photo } from '~/components/photo/photo';

import { HeaderBar, type HeaderBarProps } from './header-bar';
import { PlaceBoundary } from './place-boundary';

export interface SiteHeaderProps extends Pick<
    HeaderBarProps,
    'contactUrl' | 'items' | 'shopName' | 'visit'
> {
    readonly logo: PhotoView | null;
}

const LOGO_SIZES = '(width < 801px) 91px, 110px';

function Logo({
    logo,
    shopName,
}: {
    readonly logo: PhotoView | null;
    readonly shopName: string;
}) {
    if (!logo?.width || !logo.height) {
        return (
            <span className="block text-[clamp(14px,4.4vw,20px)] leading-tight font-extrabold tracking-[-0.03em] wrap-anywhere max-[349px]:text-[12px] desktop:text-22">
                {shopName}
            </span>
        );
    }

    return (
        <Photo
            className="block h-[38px] w-auto max-w-none max-[349px]:h-7 desktop:h-[46px]"
            isEarly
            photo={{ ...logo, alternativeText: '' }}
            sizes={LOGO_SIZES}
        />
    );
}

export function SiteHeader({
    contactUrl,
    items,
    logo,
    shopName,
    visit,
}: SiteHeaderProps) {
    const { account: Account, cartCount: CartCount, search: Search } = SLOTS;

    return (
        <HeaderBar
            account={
                Account ? (
                    <PlaceBoundary>
                        <Account />
                    </PlaceBoundary>
                ) : (
                    'Account'
                )
            }
            cartCount={
                CartCount && (
                    <PlaceBoundary>
                        <CartCount />
                    </PlaceBoundary>
                )
            }
            contactUrl={contactUrl}
            items={items}
            logo={<Logo logo={logo} shopName={shopName} />}
            search={
                Search && (
                    <PlaceBoundary>
                        <Search />
                    </PlaceBoundary>
                )
            }
            shopName={shopName}
            visit={visit}
        />
    );
}

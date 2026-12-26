import type { Photo as PhotoView } from '@minomarkt/shared/shapes/catalogue';

import { SLOTS } from '~/app/(site)/slots';
import { Photo } from '~/components/photo/photo';

import { HeaderBar, type HeaderBarProps } from './header-bar';

export interface SiteHeaderProps extends Pick<
    HeaderBarProps,
    'items' | 'shopName' | 'visit'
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
            <span className="text-22 font-extrabold tracking-[-0.03em]">
                {shopName}
            </span>
        );
    }

    return (
        <Photo
            className="block h-[38px] w-auto max-w-none max-[349px]:h-7 desktop:h-[46px]"
            isFirst
            photo={{ ...logo, alternativeText: '' }}
            sizes={LOGO_SIZES}
        />
    );
}

export function SiteHeader({
    items,
    logo,
    shopName,
    visit,
}: SiteHeaderProps) {
    const { account: Account, cartCount: CartCount, search: Search } = SLOTS;

    return (
        <HeaderBar
            account={Account ? <Account /> : 'Account'}
            cartCount={CartCount && <CartCount />}
            items={items}
            logo={<Logo logo={logo} shopName={shopName} />}
            search={Search && <Search />}
            shopName={shopName}
            visit={visit}
        />
    );
}

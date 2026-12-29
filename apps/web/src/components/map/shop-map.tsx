import 'server-only';

import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME, STORE_NAME } from '@minomarkt/shared/shop-name';
import { getTranslations } from 'next-intl/server';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { cn } from '~/lib/utils';
import { readSettings } from '~/server/shop';

import { MapCanvas } from './map-canvas';

const ROUTE_ADDRESS = 'https://google.com/maps/dir/';
const USUAL_ZOOM = 17;

type Props = {
    readonly className?: string | undefined;
    readonly isStore?: boolean;
    readonly waitsForScroll?: boolean;
    readonly zoom?: number;
};

interface PlaceOnMaps {
    readonly googleMapsPlaceId: string;
    readonly googleMapsPlaceName: string;
}

function placeOf(
    keys: PlaceOnMaps & Pick<SiteSettings['keys'], 'shopGoogleMapsPlaceId'>,
    isStore: boolean,
): PlaceOnMaps {
    return isStore && keys.shopGoogleMapsPlaceId !== ''
        ? {
              googleMapsPlaceId: keys.shopGoogleMapsPlaceId,
              googleMapsPlaceName: STORE_NAME,
          }
        : keys;
}

export function routeAddress({
    googleMapsPlaceId,
    googleMapsPlaceName,
}: PlaceOnMaps): string {
    const address = new URL(ROUTE_ADDRESS);
    address.searchParams.set('api', '1');
    if (googleMapsPlaceName !== '') {
        address.searchParams.set('destination', googleMapsPlaceName);
    }
    if (googleMapsPlaceId !== '') {
        address.searchParams.set('destination_place_id', googleMapsPlaceId);
    }
    return address.href;
}

export async function ShopMap({
    className,
    isStore = false,
    waitsForScroll = false,
    zoom = USUAL_ZOOM,
}: Props) {
    const [settings, t] = await Promise.all([
        readSettings(),
        getTranslations('frame.footer'),
    ]);
    if (isProblem(settings)) {
        return null;
    }
    const { company, keys } = settings;
    const { latitude, longitude } = company.address;
    const place = placeOf(keys, isStore);

    return (
        <Enter
            className={cn(
                'relative h-64.5 overflow-hidden rounded-corner-31-36 bg-white text-primary-950 [--enter-y:90px] desktop:h-140 narrow:h-95 large-text:h-115',
                className,
            )}
            effect={EntranceEffect.Rise}
        >
            <MapCanvas
                apiKey={
                    mayLeave(OutsideService.Google) ? keys.googleMapsKey : ''
                }
                coordinates={
                    latitude === null || longitude === null
                        ? null
                        : { lat: latitude, lng: longitude }
                }
                name={isStore ? STORE_NAME : SHOP_NAME}
                placeId={place.googleMapsPlaceId}
                waitsForScroll={waitsForScroll}
                zoom={zoom}
            />
            <ArrowLink
                className="absolute start-4 bottom-6 h-size-44-48 min-h-0 rounded-pill bg-white ps-space-16-20 pe-space-16-18 text-16-18 shadow-float transition-colors hover:bg-primary-100 in-entering:animate-enter-mark [&_.link-line]:bg-none"
                data-map-route=""
                link={{
                    opensNewTab: true,
                    title: t('route'),
                    url: routeAddress(place),
                }}
            />
        </Enter>
    );
}

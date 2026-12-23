import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

import {
    allowMap,
    markBusy,
    whenMapAllowed,
    whenNearViewport,
} from '~/scripts/utils';

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

const PIN_CLASS = 'mino-google-map__pin';

enum MapColor {
    Primary50 = '--color-primary-50',
    Primary100 = '--color-primary-100',
    Primary200 = '--color-primary-200',
    Primary300 = '--color-primary-300',
    Primary500 = '--color-primary-500',
    Primary900 = '--color-primary-900',
    Primary950 = '--color-primary-950',
    White = '--color-white',
}

const SHORT_HEX = /^#([\da-f])([\da-f])([\da-f])$/i;

function mapColor(color: MapColor): string {
    return getComputedStyle(document.documentElement)
        .getPropertyValue(color)
        .trim()
        .replace(SHORT_HEX, '#$1$1$2$2$3$3');
}

function mapStyles(): google.maps.MapTypeStyle[] {
    return [
        {
            elementType: 'geometry',
            stylers: [{ color: mapColor(MapColor.Primary100) }],
        },
        {
            elementType: 'labels.text.fill',
            stylers: [{ color: mapColor(MapColor.Primary950) }],
        },
        {
            elementType: 'labels.text.stroke',
            stylers: [{ color: mapColor(MapColor.Primary50) }],
        },
        {
            featureType: 'water',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.Primary300) }],
        },
        {
            featureType: 'water',
            elementType: 'labels.text.fill',
            stylers: [{ color: mapColor(MapColor.Primary900) }],
        },
        {
            featureType: 'landscape',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.Primary100) }],
        },
        {
            featureType: 'landscape',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }],
        },
        {
            featureType: 'landscape.natural',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.Primary200) }],
        },
        {
            featureType: 'landscape.man_made',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.Primary50) }],
        },
        { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
        { featureType: 'poi', stylers: [{ visibility: 'off' }] },
        {
            featureType: 'poi.park',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.Primary200) }],
        },
        {
            featureType: 'road',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.White) }],
        },
        {
            featureType: 'road',
            elementType: 'geometry.stroke',
            stylers: [
                { color: mapColor(MapColor.Primary200) },
                { weight: 0.5 },
            ],
        },
        {
            featureType: 'road',
            elementType: 'labels.text.fill',
            stylers: [{ color: mapColor(MapColor.Primary900) }],
        },
        {
            featureType: 'road.highway',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.Primary200) }],
        },
        {
            featureType: 'road.highway',
            elementType: 'geometry.stroke',
            stylers: [{ color: mapColor(MapColor.Primary500) }, { weight: 1 }],
        },
        {
            featureType: 'road.arterial',
            elementType: 'geometry.fill',
            stylers: [{ color: mapColor(MapColor.Primary100) }],
        },
        {
            featureType: 'road.local',
            elementType: 'labels.text.fill',
            stylers: [{ color: mapColor(MapColor.Primary900) }],
        },
        { featureType: 'transit', stylers: [{ visibility: 'off' }] },
        {
            featureType: 'administrative',
            elementType: 'geometry.stroke',
            stylers: [
                { color: mapColor(MapColor.Primary500) },
                { weight: 0.5 },
            ],
        },
        {
            featureType: 'administrative.locality',
            elementType: 'labels.text.fill',
            stylers: [{ color: mapColor(MapColor.Primary950) }],
        },
        {
            featureType: 'administrative.neighborhood',
            elementType: 'labels.text.fill',
            stylers: [{ color: mapColor(MapColor.Primary900) }],
        },
        {
            featureType: 'administrative.land_parcel',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }],
        },
    ];
}

function createMarkerContent(): HTMLElement | null {
    const template = document.querySelector<HTMLTemplateElement>(
        '[data-mino-map-marker]',
    );
    const node = template?.content.firstElementChild?.cloneNode(true);

    return node instanceof HTMLElement ? node : null;
}

function placeMarker(
    map: google.maps.Map,
    position: google.maps.LatLng | google.maps.LatLngLiteral,
): void {
    const content = createMarkerContent();
    if (!content) {
        return;
    }

    const pin = document.createElement('div');
    pin.className = PIN_CLASS;
    pin.append(content);

    const overlay = new google.maps.OverlayView();
    overlay.onAdd = () => {
        overlay.getPanes()?.markerLayer.append(pin);
    };
    overlay.draw = () => {
        const point = overlay.getProjection().fromLatLngToDivPixel(position);
        if (point) {
            pin.style.left = `${String(point.x)}px`;
            pin.style.top = `${String(point.y)}px`;
        }
    };
    overlay.onRemove = () => {
        pin.remove();
    };
    overlay.setMap(map);
}

async function initMap(el: HTMLElement): Promise<void> {
    const latitude = parseFloat(el.dataset.latitude ?? '0');
    const longitude = parseFloat(el.dataset.longitude ?? '0');
    const zoom = parseInt(el.dataset.zoom ?? '15', 10);
    const placeId = el.dataset.placeId;
    const fallback = { lat: latitude, lng: longitude };

    const mapOptions: google.maps.MapOptions = {
        center: fallback,
        zoom,
        backgroundColor: mapColor(MapColor.Primary100),
        disableDefaultUI: true,
        zoomControl: false,
        mapTypeControl: false,
        scaleControl: false,
        streetViewControl: false,
        rotateControl: false,
        fullscreenControl: false,
        keyboardShortcuts: false,
        styles: mapStyles(),
    };

    if (window.matchMedia(MOUSE_QUERY).matches) {
        mapOptions.gestureHandling = 'greedy';
        mapOptions.scrollwheel = false;
    }

    const map = new google.maps.Map(el, mapOptions);

    if (placeId) {
        try {
            const { Place } = await importLibrary('places');
            const place = new Place({ id: placeId });
            await place.fetchFields({
                fields: ['location'],
            });
            if (place.location) {
                map.setCenter(place.location);
                placeMarker(map, place.location);
            } else {
                placeMarker(map, fallback);
            }
        } catch {
            placeMarker(map, fallback);
        }
    } else {
        placeMarker(map, fallback);
    }
}

function afterFirstScroll(callback: () => void): void {
    if (window.scrollY > 0) {
        callback();
        return;
    }

    window.addEventListener('scroll', callback, { once: true, passive: true });
}

let optionsConfigured = false;

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll<HTMLElement>('.js-google-map').forEach((el) => {
        const apiKey = el.dataset.apiKey;
        if (
            !apiKey ||
            !el.dataset.latitude ||
            !el.dataset.longitude ||
            !el.dataset.zoom
        ) {
            return;
        }

        const show = el.querySelector<HTMLElement>('[data-mino-map-show]');
        let isStarted = false;
        const startMap = (): void => {
            if (isStarted) {
                return;
            }
            isStarted = true;
            const release = show ? markBusy(show) : null;
            if (!optionsConfigured) {
                setOptions({
                    key: apiKey,
                    libraries: ['places'],
                    v: 'weekly',
                });
                optionsConfigured = true;
            }

            importLibrary('maps')
                .then(() => {
                    if (el.contains(document.activeElement)) {
                        el.tabIndex = -1;
                        el.focus({ preventScroll: true });
                    }

                    return initMap(el);
                })
                .catch(() => {
                    isStarted = false;
                })
                .finally(() => release?.());
        };
        const loadWhenNear = (): void => whenNearViewport(el, startMap);
        const loadMap = (): void =>
            el.dataset.minoMapLayered === '1'
                ? afterFirstScroll(loadWhenNear)
                : loadWhenNear();

        show?.addEventListener('click', () => {
            startMap();
            allowMap();
        });
        whenMapAllowed(loadMap);
    });
});

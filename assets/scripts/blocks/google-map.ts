import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

import { whenNearViewport } from '~/scripts/utils';

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

const PIN_CLASS = 'mino-google-map__pin';

const MAP_STYLES: google.maps.MapTypeStyle[] = [
    { elementType: 'geometry', stylers: [{ color: '#f5ebdf' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#351a15' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#fbf6f1' }] },
    {
        featureType: 'water',
        elementType: 'geometry.fill',
        stylers: [{ color: '#bfb0a0' }],
    },
    {
        featureType: 'water',
        elementType: 'labels.text.fill',
        stylers: [{ color: '#7a6a5a' }],
    },
    {
        featureType: 'landscape',
        elementType: 'geometry.fill',
        stylers: [{ color: '#f5ebdf' }],
    },
    {
        featureType: 'landscape',
        elementType: 'labels',
        stylers: [{ visibility: 'off' }],
    },
    {
        featureType: 'landscape.natural',
        elementType: 'geometry.fill',
        stylers: [{ color: '#ead3be' }],
    },
    {
        featureType: 'landscape.man_made',
        elementType: 'geometry.fill',
        stylers: [{ color: '#fbf6f1' }],
    },
    { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
    {
        featureType: 'poi.park',
        elementType: 'geometry.fill',
        stylers: [{ color: '#d8c8b2' }],
    },
    {
        featureType: 'road',
        elementType: 'geometry.fill',
        stylers: [{ color: '#ffffff' }],
    },
    {
        featureType: 'road',
        elementType: 'geometry.stroke',
        stylers: [{ color: '#e0c9b0' }, { weight: 0.5 }],
    },
    {
        featureType: 'road',
        elementType: 'labels.text.fill',
        stylers: [{ color: '#63352b' }],
    },
    {
        featureType: 'road.highway',
        elementType: 'geometry.fill',
        stylers: [{ color: '#ead3be' }],
    },
    {
        featureType: 'road.highway',
        elementType: 'geometry.stroke',
        stylers: [{ color: '#c3764e' }, { weight: 1 }],
    },
    {
        featureType: 'road.arterial',
        elementType: 'geometry.fill',
        stylers: [{ color: '#f5ebdf' }],
    },
    {
        featureType: 'road.local',
        elementType: 'labels.text.fill',
        stylers: [{ color: '#7a5a45' }],
    },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    {
        featureType: 'administrative',
        elementType: 'geometry.stroke',
        stylers: [{ color: '#c3764e' }, { weight: 0.5 }],
    },
    {
        featureType: 'administrative.locality',
        elementType: 'labels.text.fill',
        stylers: [{ color: '#351a15' }],
    },
    {
        featureType: 'administrative.neighborhood',
        elementType: 'labels.text.fill',
        stylers: [{ color: '#7a5a45' }],
    },
    {
        featureType: 'administrative.land_parcel',
        elementType: 'labels',
        stylers: [{ visibility: 'off' }],
    },
];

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
        backgroundColor: '#f5ebdf',
        disableDefaultUI: true,
        zoomControl: false,
        mapTypeControl: false,
        scaleControl: false,
        streetViewControl: false,
        rotateControl: false,
        fullscreenControl: false,
        keyboardShortcuts: false,
        styles: MAP_STYLES,
    };

    if (
        el.dataset.minoMapLayered === '1' &&
        window.matchMedia(MOUSE_QUERY).matches
    ) {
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

function initOpeningTimesSelect(): void {
    const selects = document.querySelectorAll<HTMLSelectElement>(
        '.mino-google-map__opening-times-select',
    );

    for (const select of selects) {
        select.addEventListener('change', (event) => {
            const target = event.target as HTMLSelectElement;
            const selectedIndex = parseInt(target.value, 10);
            const container = target.closest('.mino-google-map__card-content');
            if (!container) {
                return;
            }
            container
                .querySelectorAll<HTMLElement>(
                    '.mino-google-map__opening-times-content',
                )
                .forEach((content) => {
                    content.style.display =
                        parseInt(
                            content.dataset.openingTimeIndex ?? '0',
                            10,
                        ) === selectedIndex
                            ? ''
                            : 'none';
                });
        });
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

const MAPS_CONSENT_CATEGORY = 'marketing';

function hasMarketingConsent(): boolean {
    return window.cmplz_has_consent?.(MAPS_CONSENT_CATEGORY) === true;
}

function showConsentPlaceholder(el: HTMLElement, load: () => void): void {
    const placeholder = el.querySelector<HTMLElement>(
        '[data-mino-map-consent]',
    );
    if (!placeholder) {
        return;
    }

    placeholder.classList.add('mino-google-map__consent--visible');

    let loaded = false;
    const trigger = (): void => {
        if (loaded) {
            return;
        }
        loaded = true;
        placeholder.classList.remove('mino-google-map__consent--visible');
        load();
    };

    placeholder
        .querySelector<HTMLElement>('[data-mino-map-consent-load]')
        ?.addEventListener('click', trigger);

    document.addEventListener('cmplz_enable_category', (event) => {
        if (
            event.detail.category === MAPS_CONSENT_CATEGORY ||
            hasMarketingConsent()
        ) {
            trigger();
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initOpeningTimesSelect();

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

        const startMap = (): void => {
            if (!optionsConfigured) {
                setOptions({
                    key: apiKey,
                    libraries: ['places'],
                    v: 'weekly',
                });
                optionsConfigured = true;
            }

            importLibrary('maps')
                .then(() => initMap(el))
                .catch(() => {});
        };
        const loadWhenNear = (): void => whenNearViewport(el, startMap);
        const loadMap = (): void =>
            el.dataset.minoMapLayered === '1'
                ? afterFirstScroll(loadWhenNear)
                : loadWhenNear();

        const requireConsent = el.dataset.minoMapRequireConsent === '1';
        if (!requireConsent || hasMarketingConsent()) {
            loadMap();
            return;
        }

        showConsentPlaceholder(el, loadMap);
    });
});

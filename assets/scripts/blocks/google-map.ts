import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

const PIN_CLASS = 'mino-google-map__pin';
const LAYER_CLASS = 'mino-google-map__layer';
const CANVAS_CLASS = 'mino-google-map__tiles';
const READY_CLASS = 'mino-google-map__layer--ready';
const WAITING = '.mino-map-waiting';
const LONGEST_LOAD = 15000;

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
    return getComputedStyle(document.body)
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

function whenDrawn(map: google.maps.Map): Promise<void> {
    return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
            reject(new Error('The map drew no tiles in time'));
        }, LONGEST_LOAD);
        google.maps.event.addListenerOnce(map, 'tilesloaded', () => {
            window.clearTimeout(timer);
            resolve();
        });
    });
}

async function placePin(
    map: google.maps.Map,
    placeId: string | undefined,
    fallback: google.maps.LatLngLiteral,
): Promise<void> {
    if (!placeId) {
        placeMarker(map, fallback);

        return;
    }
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
}

async function initMap(el: HTMLElement, canvas: HTMLElement): Promise<void> {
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

    const map = new google.maps.Map(canvas, mapOptions);

    await Promise.all([whenDrawn(map), placePin(map, placeId, fallback)]);
}

async function replaceWaiting(
    el: HTMLElement,
    layer: HTMLElement,
): Promise<void> {
    layer.classList.add(READY_CLASS);
    await Promise.allSettled(
        layer.getAnimations().map(({ finished }) => finished),
    );
    const waiting = el.querySelector(WAITING);
    if (waiting?.contains(document.activeElement)) {
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
    }
    waiting?.remove();
}

let optionsConfigured = false;

export async function showMap(el: HTMLElement, apiKey: string): Promise<void> {
    if (!optionsConfigured) {
        setOptions({ key: apiKey, libraries: ['places'], v: 'weekly' });
        optionsConfigured = true;
    }

    await importLibrary('maps');
    const layer = document.createElement('div');
    layer.className = LAYER_CLASS;
    const canvas = document.createElement('div');
    canvas.className = CANVAS_CLASS;
    layer.append(canvas);
    el.append(layer);
    try {
        await initMap(el, canvas);
    } catch (error) {
        layer.remove();
        throw error;
    }
    await replaceWaiting(el, layer);
}

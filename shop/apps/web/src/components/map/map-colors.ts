import { COLORS } from '@minomarkt/theme/colors';

export const MAP_BACKGROUND = COLORS['primary-100'];

export const MAP_STYLES: google.maps.MapTypeStyle[] = [
    {
        elementType: 'geometry',
        stylers: [{ color: COLORS['primary-100'] }],
    },
    {
        elementType: 'labels.text.fill',
        stylers: [{ color: COLORS['primary-950'] }],
    },
    {
        elementType: 'labels.text.stroke',
        stylers: [{ color: COLORS['primary-50'] }],
    },
    {
        featureType: 'water',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS['primary-300'] }],
    },
    {
        featureType: 'water',
        elementType: 'labels.text.fill',
        stylers: [{ color: COLORS['primary-900'] }],
    },
    {
        featureType: 'landscape',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS['primary-100'] }],
    },
    {
        featureType: 'landscape',
        elementType: 'labels',
        stylers: [{ visibility: 'off' }],
    },
    {
        featureType: 'landscape.natural',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS['primary-200'] }],
    },
    {
        featureType: 'landscape.man_made',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS['primary-50'] }],
    },
    { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
    {
        featureType: 'poi.park',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS['primary-200'] }],
    },
    {
        featureType: 'road',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS.white }],
    },
    {
        featureType: 'road',
        elementType: 'geometry.stroke',
        stylers: [
            { color: COLORS['primary-200'] },
            { weight: 0.5 },
        ],
    },
    {
        featureType: 'road',
        elementType: 'labels.text.fill',
        stylers: [{ color: COLORS['primary-900'] }],
    },
    {
        featureType: 'road.highway',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS['primary-200'] }],
    },
    {
        featureType: 'road.highway',
        elementType: 'geometry.stroke',
        stylers: [{ color: COLORS['primary-500'] }, { weight: 1 }],
    },
    {
        featureType: 'road.arterial',
        elementType: 'geometry.fill',
        stylers: [{ color: COLORS['primary-100'] }],
    },
    {
        featureType: 'road.local',
        elementType: 'labels.text.fill',
        stylers: [{ color: COLORS['primary-900'] }],
    },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    {
        featureType: 'administrative',
        elementType: 'geometry.stroke',
        stylers: [
            { color: COLORS['primary-500'] },
            { weight: 0.5 },
        ],
    },
    {
        featureType: 'administrative.locality',
        elementType: 'labels.text.fill',
        stylers: [{ color: COLORS['primary-950'] }],
    },
    {
        featureType: 'administrative.neighborhood',
        elementType: 'labels.text.fill',
        stylers: [{ color: COLORS['primary-900'] }],
    },
    {
        featureType: 'administrative.land_parcel',
        elementType: 'labels',
        stylers: [{ visibility: 'off' }],
    },
];

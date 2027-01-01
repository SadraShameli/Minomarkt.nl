import type { NextConfig } from 'next';

export const PHOTO_SETTINGS = {
    deviceSizes: [480, 640, 750, 900, 1080, 1200, 1600, 2048],
    formats: ['image/avif', 'image/webp'],
    imageSizes: [256],
    minimumCacheTTL: 365 * 24 * 60 * 60,
    localPatterns: [{ pathname: '/api/media/file/**', search: '' }],
} satisfies NextConfig['images'];

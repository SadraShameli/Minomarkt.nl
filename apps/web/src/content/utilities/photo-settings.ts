import type { NextConfig } from 'next';

export const PHOTO_SETTINGS = {
    deviceSizes: [480, 640, 900, 1080, 1200, 1600, 2048],
    formats: ['image/avif', 'image/webp'],
    imageSizes: [256],
    localPatterns: [{ pathname: '/api/media/file/**', search: '' }],
} satisfies NextConfig['images'];

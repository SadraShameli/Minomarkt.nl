import { generatePageMetadata, NotFoundPage } from '@payloadcms/next/views';
import type { Metadata } from 'next';

import config from '~/payload.config';

import { importMap } from '../importMap.js';

interface AdminNotFoundProps {
    readonly params: Promise<{ segments: string[] }>;
    readonly searchParams: Promise<Record<string, string | string[]>>;
}

export function generateMetadata({
    params,
    searchParams,
}: AdminNotFoundProps): Promise<Metadata> {
    return generatePageMetadata({ config, params, searchParams });
}

export default function AdminNotFound({
    params,
    searchParams,
}: AdminNotFoundProps) {
    return NotFoundPage({ config, importMap, params, searchParams });
}

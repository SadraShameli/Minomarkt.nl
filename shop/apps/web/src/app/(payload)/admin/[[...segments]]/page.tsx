import { generatePageMetadata, RootPage } from '@payloadcms/next/views';
import type { Metadata } from 'next';

import config from '~/payload.config';

import { importMap } from '../importMap.js';

interface AdminPageProps {
    readonly params: Promise<{ segments: string[] }>;
    readonly searchParams: Promise<Record<string, string | string[]>>;
}

export function generateMetadata({
    params,
    searchParams,
}: AdminPageProps): Promise<Metadata> {
    return generatePageMetadata({ config, params, searchParams });
}

export default function AdminPage({ params, searchParams }: AdminPageProps) {
    return RootPage({ config, importMap, params, searchParams });
}

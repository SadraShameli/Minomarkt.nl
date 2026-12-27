import { generatePageMetadata, RootPage } from '@payloadcms/next/views';
import type { Metadata } from 'next';
import { connection } from 'next/server';

import config from '~/payload.config';

import { importMap } from '../importMap.js';

interface AdminPageProps {
    readonly params: Promise<{ segments: string[] }>;
    readonly searchParams: Promise<Record<string, string | string[]>>;
}

export async function generateMetadata({
    params,
    searchParams,
}: AdminPageProps): Promise<Metadata> {
    await connection();
    return generatePageMetadata({ config, params, searchParams });
}

export default async function AdminPage({
    params,
    searchParams,
}: AdminPageProps) {
    await connection();
    return RootPage({ config, importMap, params, searchParams });
}

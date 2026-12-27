import { generatePageMetadata, NotFoundPage } from '@payloadcms/next/views';
import type { Metadata } from 'next';
import { connection } from 'next/server';

import config from '~/payload.config';

import { importMap } from '../importMap.js';

interface AdminNotFoundProps {
    readonly params: Promise<{ segments: string[] }>;
    readonly searchParams: Promise<Record<string, string | string[]>>;
}

export async function generateMetadata({
    params,
    searchParams,
}: AdminNotFoundProps): Promise<Metadata> {
    await connection();
    return generatePageMetadata({ config, params, searchParams });
}

export default async function AdminNotFound({
    params,
    searchParams,
}: AdminNotFoundProps) {
    await connection();
    return NotFoundPage({ config, importMap, params, searchParams });
}

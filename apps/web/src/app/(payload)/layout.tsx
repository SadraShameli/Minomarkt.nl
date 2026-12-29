import '@payloadcms/next/css';

import { ContentPlace } from '@minomarkt/shared/values/content-place';
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { ServerFunctionClient } from 'payload';
import type { ReactNode } from 'react';

import { placeOf } from '~/content/sign-in/place';
import config from '~/payload.config';

import { importMap } from './admin/importMap.js';

const serverFunction: ServerFunctionClient = async (question) => {
    'use server';
    if (placeOf(await headers()) !== ContentPlace.Editor) {
        notFound();
    }
    return handleServerFunctions({ ...question, config, importMap });
};

export const instant = false;

export default async function PayloadLayout({
    children,
}: {
    children: ReactNode;
}) {
    await connection();
    return (
        <RootLayout
            config={config}
            importMap={importMap}
            serverFunction={serverFunction}
        >
            {children}
        </RootLayout>
    );
}

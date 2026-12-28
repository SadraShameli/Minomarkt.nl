import '@payloadcms/next/css';

import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import { connection } from 'next/server';
import type { ServerFunctionClient } from 'payload';
import type { ReactNode } from 'react';

import config from '~/payload.config';

import { importMap } from './admin/importMap.js';

const serverFunction: ServerFunctionClient = async (question) => {
    'use server';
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

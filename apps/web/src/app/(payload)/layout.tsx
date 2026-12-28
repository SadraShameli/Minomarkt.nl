import '@payloadcms/next/css';

import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import type { ServerFunctionClient } from 'payload';
import type { ReactNode } from 'react';

import config from '~/payload.config';

import { importMap } from './admin/importMap.js';

const serverFunction: ServerFunctionClient = async (question) => {
    'use server';
    return handleServerFunctions({ ...question, config, importMap });
};

export default function PayloadLayout({ children }: { children: ReactNode }) {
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

'use client';

import {
    Button,
    useConfig,
    useDocumentDrawer,
    useDocumentInfo,
} from '@payloadcms/ui';
import { useRouter } from 'next/navigation';
import type { DefaultCellComponentProps } from 'payload';
import { formatAdminURL } from 'payload/shared';

interface RedirectButtonProps {
    readonly address: unknown;
    readonly onMade: () => void;
}

function RedirectButton({ address, onMade }: RedirectButtonProps) {
    const [Drawer, , { closeDrawer, openDrawer }] = useDocumentDrawer({
        collectionSlug: 'redirects',
    });
    return (
        <>
            <Button buttonStyle="secondary" onClick={openDrawer} size="small">
                Maak doorverwijzing
            </Button>
            <Drawer
                initialData={{ from: address }}
                onSave={() => {
                    closeDrawer();
                    onMade();
                }}
                redirectAfterCreate={false}
            />
        </>
    );
}

export function MakeRedirect() {
    const router = useRouter();
    const { config } = useConfig();
    const { initialData } = useDocumentInfo();
    const address: unknown = initialData?.address;
    const list = formatAdminURL({
        adminRoute: config.routes.admin,
        path: '/collections/unknown-addresses',
    });
    return (
        <RedirectButton
            address={address}
            onMade={() => router.push(list)}
        />
    );
}

export function MakeRedirectInList({ rowData }: DefaultCellComponentProps) {
    const router = useRouter();
    const address: unknown = rowData.address;
    return (
        <RedirectButton
            address={address}
            onMade={() => router.refresh()}
        />
    );
}

'use client';

import { QRCodeSVG } from 'qrcode.react';

export function QrCode({ address }: { readonly address: string }) {
    return (
        <QRCodeSVG
            aria-label={address}
            bgColor="transparent"
            boostLevel={false}
            className="block size-full"
            fgColor="currentColor"
            level="M"
            value={address}
        />
    );
}

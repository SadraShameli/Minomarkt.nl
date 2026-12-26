import { create } from 'qrcode';

function drawingOf(address: string): { path: string; size: number } {
    const { modules } = create(address, { errorCorrectionLevel: 'M' });
    const places = Array.from({ length: modules.size }, (_, place) => place);
    const cells = places.flatMap((row) =>
        places
            .filter((column) => modules.get(row, column))
            .map((column) => `M${column} ${row}h1v1h-1z`),
    );
    return { path: cells.join(''), size: modules.size };
}

export function QrCode({ address }: { readonly address: string }) {
    const { path, size } = drawingOf(address);

    return (
        <svg
            aria-label={address}
            className="block size-full"
            role="img"
            shapeRendering="crispEdges"
            viewBox={`0 0 ${size} ${size}`}
        >
            <path d={path} fill="currentColor" />
        </svg>
    );
}

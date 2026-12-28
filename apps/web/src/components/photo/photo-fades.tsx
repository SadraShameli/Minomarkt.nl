import { fadePhotos } from './fade-photos';

export function PhotoFades({ nonce }: { nonce?: string | undefined }) {
    return (
        <script
            dangerouslySetInnerHTML={{ __html: `(${fadePhotos.toString()})()` }}
            nonce={nonce}
        />
    );
}

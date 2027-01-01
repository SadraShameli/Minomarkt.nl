import { fadePhotos } from './fade-photos';
import { loadNearPhotos } from './load-near';

const SCRIPT = `(${fadePhotos.toString()})();(${loadNearPhotos.toString()})()`;

export function PhotoScripts({ nonce }: { nonce?: string | undefined }) {
    return (
        <script dangerouslySetInnerHTML={{ __html: SCRIPT }} nonce={nonce} />
    );
}

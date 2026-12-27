import { captureError } from '@minomarkt/observability/logger';

export async function checkPhotoLibrary(): Promise<void> {
    try {
        await import('sharp');
    } catch (error) {
        captureError(error, { tag: 'photos' });
    }
}

export function whenLoaded(image: HTMLImageElement): Promise<void> {
    image.loading = 'eager';

    return new Promise((resolve, reject) => {
        const finish = (): void => {
            if (image.naturalWidth > 0) {
                resolve();
            } else {
                reject(new Error(`image without content: ${image.alt}`));
            }
        };
        if (image.complete) {
            finish();
            return;
        }
        image.addEventListener('load', finish, { once: true });
        image.addEventListener('error', finish, { once: true });
    });
}

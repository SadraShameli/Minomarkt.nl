enum PhotoSelector {
    Choice = '[data-mino-photo-choice]',
    Photo = '[data-mino-photo]',
}

async function load(photo: HTMLImageElement): Promise<void> {
    photo.loading = 'eager';
    try {
        await photo.decode();
    } catch (error) {
        console.error('[Mino Product] Photo could not be loaded', error);
    }
}

export function initPhotoChoice(root: HTMLElement): void {
    const photos = Array.from(
        root.querySelectorAll<HTMLImageElement>(PhotoSelector.Photo),
    );
    const choices = Array.from(
        root.querySelectorAll<HTMLButtonElement>(PhotoSelector.Choice),
    );

    choices.forEach((choice, index) => {
        choice.addEventListener('click', () => {
            const chosen = photos[index];
            if (!chosen) {
                return;
            }

            for (const other of choices) {
                other.setAttribute('aria-pressed', String(other === choice));
            }
            void load(chosen).then(() => {
                if (choice.getAttribute('aria-pressed') !== 'true') {
                    return;
                }
                for (const photo of photos) {
                    photo.hidden = photo !== chosen;
                }
            });
        });
    });
}

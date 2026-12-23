const FAMILY_PROPERTIES = [
    '--font-family-body',
    '--font-family-heading',
    '--font-family-display',
];

function familyName(value: string | undefined): string {
    return (value ?? '').replace(/["']/g, '').trim();
}

export async function loadScreenFonts(): Promise<void> {
    const style = getComputedStyle(document.body);
    const families = new Set(
        FAMILY_PROPERTIES.map((property) =>
            familyName(style.getPropertyValue(property).split(',')[0]),
        ),
    );
    const faces = Array.from(document.fonts).filter(({ family }) =>
        families.has(familyName(family)),
    );
    const results = await Promise.allSettled(faces.map((face) => face.load()));
    for (const result of results) {
        if (result.status === 'rejected') {
            console.warn('[Mino TV] a menu font did not load', result.reason);
        }
    }
}

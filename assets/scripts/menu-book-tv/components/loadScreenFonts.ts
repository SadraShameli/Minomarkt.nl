const FAMILY_PROPERTIES = ['--font-family-body', '--font-family-heading'];

export async function loadScreenFonts(): Promise<void> {
    const style = getComputedStyle(document.body);
    const families = FAMILY_PROPERTIES.map((property) =>
        style.getPropertyValue(property),
    ).join();
    const faces = Array.from(document.fonts).filter(({ family }) =>
        families.includes(family.replaceAll('"', '')),
    );
    const results = await Promise.allSettled(faces.map((face) => face.load()));
    for (const result of results) {
        if (result.status === 'rejected') {
            console.warn('[Mino TV] a menu font did not load', result.reason);
        }
    }
}

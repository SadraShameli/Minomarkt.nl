export function outsideSettings(address: string) {
    return {
        BREVO_API_ROOT: `${address}/brevo`,
        GOOGLE_API_ROOT: `${address}/google`,
    };
}

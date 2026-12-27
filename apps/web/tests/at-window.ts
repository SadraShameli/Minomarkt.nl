export function isAtWindow(): boolean {
    const state: unknown = window.history.state;
    return (
        typeof state === 'object' &&
        state !== null &&
        'minoWindow' in state &&
        state.minoWindow === true
    );
}

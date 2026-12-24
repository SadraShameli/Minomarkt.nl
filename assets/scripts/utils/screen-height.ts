const probe = document.createElement('div');
Object.assign(probe.style, {
    height: '100svh',
    left: '0',
    pointerEvents: 'none',
    position: 'fixed',
    top: '0',
    visibility: 'hidden',
    width: '0',
});

export function steadyScreenHeight(): number {
    if (!probe.isConnected) {
        document.body.append(probe);
    }

    return probe.offsetHeight;
}

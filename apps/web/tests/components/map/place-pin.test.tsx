import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { PlacePin } from '~/components/map/place-pin';

const { libraries, setMap } = vi.hoisted(() => ({
    libraries: { places: null as object | null },
    setMap: vi.fn(),
}));

const PLACE = { lat: 52, lng: 4 };
const map = { setCenter: vi.fn() };

vi.mock('@vis.gl/react-google-maps', () => ({
    useMap: () => map,
    useMapsLibrary: () => libraries.places,
}));

class InventedOverlay {
    onAdd: () => void = () => undefined;

    getPanes() {
        return { markerLayer: document.body };
    }

    setMap(shown: object | null): void {
        setMap(shown);
        if (shown !== null) {
            this.onAdd();
        }
    }
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    libraries.places = null;
});

it('stands on the map, and leaves with its part of the page', () => {
    vi.stubGlobal('google', { maps: { OverlayView: InventedOverlay } });
    const { unmount } = render(
        <PlacePin fallback={PLACE} name="Mino Grill" placeId="" />,
    );
    expect(screen.getByText('Mino Grill')).toBeDefined();
    expect(setMap).toHaveBeenCalledExactlyOnceWith(map);
    unmount();
    expect(setMap).toHaveBeenLastCalledWith(null);
});

it('waits for the place that Google knows', () => {
    render(<PlacePin fallback={PLACE} name="Mino Grill" placeId="invented" />);
    expect(screen.queryByText('Mino Grill')).toBeNull();
    expect(setMap).not.toHaveBeenCalled();
});

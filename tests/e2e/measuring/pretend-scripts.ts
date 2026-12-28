export const MEASUREMENT_ID = 'G-PROEF1234';
export const VISITOR_NUMBER = '123456789.1700000000';
export const HIT_ADDRESS = 'https://www.google-analytics.com/g/collect';
export const RECORDING_ADDRESS = 'https://b.clarity.ms/collect';
export const LAST_CALL = 'https://www.google-analytics.com/last-call';
const WAITING_HIT = 'user_engagement';

interface TagSettings {
    readonly hitAddress: string;
    readonly measurementId: string;
    readonly recorderAddress: string;
    readonly visitorNumber: string;
    readonly waitingHit: string;
}

function pretendTag(settings: TagSettings): void {
    const shown = window as unknown as {
        dataLayer: Record<string, unknown>[];
    };
    const { history, location } = window;
    let ecommerce: Record<string, unknown> | null = null;
    let lastAddress = '';
    let hasWaitingHit = false;

    const isOff = (): boolean =>
        Reflect.get(window, `ga-disable-${settings.measurementId}`) === true;
    const sendNow = (name: string, details: unknown): void => {
        const address = new URL(settings.hitAddress);
        address.searchParams.set('en', name);
        address.searchParams.set('dl', location.href);
        address.searchParams.set('dr', document.referrer);
        address.searchParams.set('details', JSON.stringify(details));
        void window.fetch(address, {
            keepalive: true,
            method: 'POST',
            mode: 'no-cors',
        });
    };
    const send = (name: string, details: unknown): void => {
        if (!isOff()) {
            hasWaitingHit = true;
            sendNow(name, details);
        }
    };
    const remember = (): void => {
        const kept = '; Max-Age=63072000; Path=/; SameSite=Lax';
        const stream = settings.measurementId.replace('G-', '');
        document.cookie = `_ga=GA1.1.${settings.visitorNumber}${kept}`;
        document.cookie = `_ga_${stream}=GS2.1.s1700000000$o1$g0$t1700000000$j60$l0$h0${kept}`;
    };
    const viewPage = (): void => {
        if (location.href !== lastAddress) {
            lastAddress = location.href;
            send('page_view', {});
        }
    };
    const startRecorder = (): void => {
        const script = document.createElement('script');
        script.src = settings.recorderAddress;
        document.head.append(script);
    };
    const readCommand = ([kind, name, details]: unknown[]): void => {
        const signals = details as Record<string, unknown> | undefined;
        if (kind === 'event') {
            send(String(name), signals ?? {});
        } else if (kind === 'consent') {
            if (signals?.analytics_storage === 'granted') {
                if (!isOff()) {
                    remember();
                }
            } else if (hasWaitingHit) {
                hasWaitingHit = false;
                window.setTimeout(() => sendNow(settings.waitingHit, {}), 100);
            }
        }
    };
    const readEvent = (entry: Record<string, unknown>): void => {
        const { event, ...details } = entry;
        if ('ecommerce' in entry) {
            const next = entry.ecommerce as Record<string, unknown> | null;
            ecommerce = next === null ? null : { ...ecommerce, ...next };
        }
        if (event === 'statistics_allowed') {
            startRecorder();
        } else if (typeof event === 'string' && !event.startsWith('gtm.')) {
            send(event, 'ecommerce' in entry ? { ecommerce } : details);
        }
    };
    const read = (entry: Record<string, unknown>): void => {
        if (Object.prototype.toString.call(entry) === '[object Arguments]') {
            readCommand(Array.from(entry as unknown as ArrayLike<unknown>));
        } else {
            readEvent(entry);
        }
    };

    const earlier = [...shown.dataLayer];
    const push = shown.dataLayer.push.bind(shown.dataLayer);
    shown.dataLayer.push = (...entries) => {
        const length = push(...entries);
        for (const entry of entries) {
            read(entry);
        }
        return length;
    };
    for (const method of ['pushState', 'replaceState'] as const) {
        const inner = history[method].bind(history);
        history[method] = function changeAddress(...given) {
            inner(...given);
            viewPage();
        };
    }
    window.addEventListener('popstate', viewPage);
    for (const entry of earlier) {
        if (Reflect.get(entry, '0') === 'consent') {
            read(entry);
        }
    }
    viewPage();
    for (const entry of earlier) {
        if (Reflect.get(entry, '0') !== 'consent') {
            read(entry);
        }
    }
}

function pretendRecorder(address: string): void {
    const kept = '; Max-Age=86400; Path=/; SameSite=Lax';
    document.cookie = `_clck=verzonnen${kept}`;
    document.cookie = `_clsk=verzonnen${kept}`;
    const record = (): void => {
        void window.fetch(address, { method: 'POST', mode: 'no-cors' });
    };
    const timer = window.setInterval(record, 300);
    record();
    Reflect.set(window, 'clarity', (command: string) => {
        if (command === 'stop') {
            window.clearInterval(timer);
        }
    });
}

function pretendMaps(): void {
    type Listener = () => void;
    const { maps } = (
        window as unknown as { google: { maps: Record<string, unknown> } }
    ).google;
    const ready = maps.__ib__ as Listener;

    class PretendMap {
        private readonly listeners = new Map<string, Set<Listener>>();

        public constructor(
            private readonly element: HTMLElement,
            options: Readonly<Record<string, unknown>>,
        ) {
            Reflect.set(window, 'pretendMap', { options });
            window.setTimeout(() => this.tell('tilesloaded'), 50);
        }

        public addListener(name: string, listener: Listener) {
            const known = this.listeners.get(name) ?? new Set();
            this.listeners.set(name, known.add(listener));
            return { remove: () => known.delete(listener) };
        }

        public getDiv(): HTMLElement {
            return this.element;
        }

        public moveCamera(): void {
            this.tell('idle');
        }

        public setCenter(): void {
            this.tell('idle');
        }

        public setOptions(): void {
            this.tell('idle');
        }

        private tell(name: string): void {
            for (const listener of this.listeners.get(name) ?? []) {
                listener();
            }
        }
    }

    class PretendOverlay {
        private pane: HTMLElement | null = null;

        public getPanes() {
            return { markerLayer: this.pane };
        }

        public getProjection() {
            return { fromLatLngToDivPixel: () => ({ x: 100, y: 100 }) };
        }

        public setMap(map: PretendMap | null): void {
            const own = this as unknown as Record<
                'draw' | 'onAdd' | 'onRemove',
                Listener
            >;
            if (map === null) {
                own.onRemove();
                this.pane?.remove();
                return;
            }
            this.pane = document.createElement('div');
            this.pane.style.position = 'absolute';
            map.getDiv().append(this.pane);
            own.onAdd();
            own.draw();
        }
    }

    class PretendPlace {
        public readonly location = null;

        public async fetchFields(): Promise<void> {
            await Promise.resolve();
        }
    }

    Object.assign(maps, {
        event: {
            addListener: (map: PretendMap, name: string, listener: Listener) =>
                map.addListener(name, listener),
            clearInstanceListeners: () => undefined,
        },
        importLibrary: async () => ({
            Map: PretendMap,
            Place: PretendPlace,
        }),
        Map: PretendMap,
        OverlayView: PretendOverlay,
        Settings: { getInstance: () => ({}) },
    });
    ready();
}

function pretendReviews(): void {
    Reflect.set(window, 'gapi', {
        load: (_part: string, isLoaded: () => void) => {
            Reflect.set(Reflect.get(window, 'gapi') as object, 'surveyoptin', {
                render: (question: Record<string, string>) => {
                    const address = new URL(
                        'https://apis.google.com/pretend-question',
                    );
                    address.search = String(new URLSearchParams(question));
                    void window.fetch(address, { mode: 'no-cors' });
                },
            });
            isLoaded();
        },
    });
}

export const TAG_SCRIPT = `(${pretendTag.toString()})(${JSON.stringify({
    hitAddress: HIT_ADDRESS,
    measurementId: MEASUREMENT_ID,
    recorderAddress: 'https://www.clarity.ms/tag/verzonnen',
    visitorNumber: VISITOR_NUMBER,
    waitingHit: WAITING_HIT,
} satisfies TagSettings)});`;

export const RECORDER_SCRIPT = `(${pretendRecorder.toString()})(${JSON.stringify(RECORDING_ADDRESS)});`;

export const MAPS_SCRIPT = `(${pretendMaps.toString()})();`;

export const REVIEWS_SCRIPT = `(${pretendReviews.toString()})();`;

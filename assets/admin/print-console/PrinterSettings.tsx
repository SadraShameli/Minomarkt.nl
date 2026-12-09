import { useState } from 'react';

import type {
    PrintLabels,
    PrintSettings,
    PrintStation,
} from '~/printing/contracts';
import type { PaperLayout } from '~/printing/protocol';

import { PaperSelect } from '~/admin/print-console/PaperSelect';
import { PaperFormat } from '~/printing/PaperFormat';

interface PairResult {
    station: PrintStation;
    key: string;
}
interface Props {
    stations: PrintStation[];
    settings: PrintSettings;
    labels: PrintLabels;
    now: number;
    busy: boolean;
    onChange(settings: PrintSettings): void;
    onSave(): void;
    onRevoke(station: PrintStation): void;
    onPair(name: string, layout: PaperLayout): Promise<PairResult | undefined>;
}

const ONLINE_SECONDS = 45;

export function PrinterSettings({
    stations,
    settings,
    labels: l,
    now,
    busy,
    onChange,
    onSave,
    onRevoke,
    onPair,
}: Props) {
    const [name, setName] = useState('');
    const [paired, setPaired] = useState<PairResult | null>(null);
    const [revealed, setRevealed] = useState(false);
    const [copied, setCopied] = useState(false);
    const [copyFailed, setCopyFailed] = useState(false);
    return (
        <>
            <div className="mino-print-console__stations">
                {stations
                    .filter((station) => station.enabled)
                    .map((station) => (
                        <div
                            className="mino-print-console__station"
                            key={station.id}
                        >
                            <strong>{station.name}</strong>
                            <span>
                                {now - station.lastSeen <= ONLINE_SECONDS
                                    ? l.online
                                    : l.offline}{' '}
                                · {PaperFormat.label(station.layout)}
                            </span>
                            {station.message && (
                                <span className="mino-print-console__warning">
                                    {station.message}
                                </span>
                            )}
                            <button
                                type="button"
                                className="button-link"
                                disabled={busy}
                                onClick={() => onRevoke(station)}
                            >
                                {l.revoke}
                            </button>
                        </div>
                    ))}
                {!stations.some((station) => station.enabled) && (
                    <p>{l.noStation}</p>
                )}
            </div>
            <details className="mino-print-console__settings">
                <summary>{l.settings}</summary>
                <div className="mino-print-console__settings-fields">
                    <label className="mino-print-console__field">
                        {l.layout}
                        <PaperSelect
                            value={settings.layout}
                            onChange={(layout) =>
                                onChange({
                                    ...settings,
                                    layout,
                                    stationId: '',
                                    automatic: false,
                                })
                            }
                        />
                    </label>
                    <label className="mino-print-console__field">
                        {l.printer}
                        <select
                            value={settings.stationId}
                            onChange={(event) =>
                                onChange({
                                    ...settings,
                                    stationId: event.target.value,
                                })
                            }
                        >
                            <option value="">{l.none}</option>
                            {stations
                                .filter(
                                    (station) =>
                                        station.enabled &&
                                        station.layout === settings.layout,
                                )
                                .map((station) => (
                                    <option key={station.id} value={station.id}>
                                        {station.name}
                                    </option>
                                ))}
                        </select>
                    </label>
                    <label>
                        <input
                            type="checkbox"
                            checked={settings.automatic}
                            disabled={!settings.stationId}
                            onChange={(event) =>
                                onChange({
                                    ...settings,
                                    automatic: event.target.checked,
                                })
                            }
                        />
                        {l.automatic}
                    </label>
                    <button
                        type="button"
                        className="button"
                        disabled={busy}
                        onClick={onSave}
                    >
                        {l.save}
                    </button>
                </div>
                <form
                    className="mino-print-console__pair"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void onPair(name, settings.layout).then((result) => {
                            if (result) {
                                setPaired(result);
                                setName('');
                                setCopied(false);
                                setRevealed(false);
                                setCopyFailed(false);
                            }
                        });
                    }}
                >
                    <label className="mino-print-console__field">
                        {l.name}
                        <input
                            required
                            maxLength={80}
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                        />
                    </label>
                    <button className="button" disabled={busy} type="submit">
                        {l.pair}
                    </button>
                </form>
            </details>
            {paired && (
                <section
                    className="mino-print-console__pair-result"
                    aria-live="polite"
                >
                    <p>{l.stationKey}</p>
                    <p>
                        <code>{paired.station.id}</code>
                    </p>
                    <input
                        readOnly
                        type={revealed ? 'text' : 'password'}
                        value={paired.key}
                        aria-label={l.stationKey}
                    />
                    <button
                        type="button"
                        className="button"
                        onClick={() => {
                            void navigator.clipboard
                                .writeText(paired.key)
                                .then(() => {
                                    setCopied(true);
                                    setCopyFailed(false);
                                })
                                .catch(() => {
                                    setCopied(false);
                                    setRevealed(false);
                                    setCopyFailed(true);
                                });
                        }}
                    >
                        {l.copy}
                        {copied ? `: ${l.copied}` : ''}
                    </button>
                    <button
                        type="button"
                        className="button"
                        onClick={() => setRevealed(!revealed)}
                    >
                        {revealed ? l.hideKey : l.revealKey}
                    </button>
                    {copyFailed && <p role="alert">{l.copyFailed}</p>}
                    <button
                        type="button"
                        className="button"
                        onClick={() => {
                            setPaired(null);
                            setRevealed(false);
                            setCopyFailed(false);
                        }}
                    >
                        {l.close}
                    </button>
                </section>
            )}
        </>
    );
}

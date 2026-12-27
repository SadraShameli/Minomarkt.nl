import { valueText } from '@minomarkt/emails/lib/report-value';
import {
    type ReportBlock,
    type ReportBlockKind,
    ReportValue,
} from '@minomarkt/shared/shapes/report';
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

const HEIGHT = 260;

type Bars = Extract<ReportBlock, { kind: typeof ReportBlockKind.Bars }>;

export function Chart({ block: { bars, title } }: { readonly block: Bars }) {
    const [first] = bars;
    const written = (amount: unknown): string => {
        const value = ReportValue.safeParse({
            kind: first?.value.kind,
            value: Math.round(Number(amount)),
        });
        return value.success ? valueText(value.data) : '';
    };
    return (
        <>
            <div aria-hidden="true" className="px-6 py-4">
                <ResponsiveContainer height={HEIGHT} width="100%">
                    <BarChart
                        accessibilityLayer={false}
                        data={bars.map(({ label, value }) => ({
                            amount: value.value,
                            label,
                        }))}
                    >
                        <CartesianGrid
                            stroke="var(--border-base)"
                            vertical={false}
                        />
                        <XAxis
                            dataKey="label"
                            stroke="var(--fg-muted)"
                            tickLine={false}
                        />
                        <YAxis
                            allowDecimals={false}
                            stroke="var(--fg-muted)"
                            tickFormatter={written}
                            tickLine={false}
                            width={90}
                        />
                        <Tooltip
                            cursor={{ fill: 'var(--bg-base-hover)' }}
                            formatter={(amount) => [written(amount), title]}
                        />
                        <Bar
                            dataKey="amount"
                            fill="var(--tag-blue-icon)"
                            isAnimationActive={false}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <table className="sr-only">
                <caption>{title}</caption>
                <tbody>
                    {bars.map(({ label, value }) => (
                        <tr key={label}>
                            <th scope="row">{label}</th>
                            <td>{valueText(value)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}

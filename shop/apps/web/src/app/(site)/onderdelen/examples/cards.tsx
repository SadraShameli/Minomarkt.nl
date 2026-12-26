'use client';

import { Bar, BarChart, XAxis } from 'recharts';

import { Icon, IconName } from '~/components/icons';
import {
    Alert,
    AlertAction,
    AlertContent,
    AlertDescription,
    AlertTitle,
} from '~/components/ui/alert';
import { AspectRatio } from '~/components/ui/aspect-ratio';
import { Button } from '~/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '~/components/ui/card';
import {
    type ChartConfig,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from '~/components/ui/chart';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import {
    Item,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from '~/components/ui/item';
import {
    Progress,
    ProgressLabel,
    ProgressValue,
} from '~/components/ui/progress';
import { Separator } from '~/components/ui/separator';
import { Skeleton } from '~/components/ui/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';

const DAYS = [
    { delivery: '16:00 - 21:00', name: 'Maandag', shop: '12:00 - 21:00' },
    { delivery: '16:00 - 21:00', name: 'Dinsdag', shop: '12:00 - 21:00' },
    { delivery: 'Gesloten', name: 'Woensdag', shop: 'Gesloten' },
];
const TODAY = 'Dinsdag';

const PORTIONS = [
    { amount: 12, day: 'ma' },
    { amount: 18, day: 'di' },
    { amount: 9, day: 'wo' },
];
const CHART: ChartConfig = {
    amount: { color: 'var(--color-chart-1)', label: 'Porties' },
};

type Ground = 'default' | 'white';

function Signs({ ground }: { ground: Ground }) {
    return (
        <>
            <Alert>
                <Icon name={IconName.Check} />
                <AlertContent>Je gegevens zijn opgeslagen.</AlertContent>
            </Alert>
            <Alert variant="destructive">
                <Icon name={IconName.Alert} />
                <AlertContent>
                    <AlertTitle>Controleer je gegevens</AlertTitle>
                    <AlertDescription>
                        <p>Vul je telefoonnummer in.</p>
                        <p>
                            Lukt het niet? <a href="#cards">Neem contact op</a>.
                        </p>
                    </AlertDescription>
                </AlertContent>
            </Alert>
            <Alert variant="info">
                <Icon name={IconName.Info} />
                <AlertContent>Je mandje is bijgewerkt.</AlertContent>
                <AlertAction>
                    <Button size="link" variant="link">
                        <span className="link-line">Bekijken</span>
                    </Button>
                </AlertAction>
            </Alert>
            <Table variant={ground}>
                <TableHeader>
                    <TableRow>
                        <TableHead scope="col">Dag</TableHead>
                        <TableHead scope="col">Winkel</TableHead>
                        <TableHead scope="col">Bezorgen</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {DAYS.map(({ delivery, name, shop }) => (
                        <TableRow
                            aria-current={name === TODAY ? 'date' : undefined}
                            key={name}
                        >
                            <TableHead scope="row">{name}</TableHead>
                            <TableCell label="Winkel">{shop}</TableCell>
                            <TableCell label="Bezorgen">{delivery}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            <ItemGroup>
                <Item
                    render={<a href="#cards" />}
                    variant={ground === 'white' ? 'white' : 'muted'}
                >
                    <ItemMedia variant="icon">
                        <Icon name={IconName.Pin} />
                    </ItemMedia>
                    <ItemContent>
                        <ItemTitle>Adres</ItemTitle>
                        <ItemDescription>Voorbeeldstraat 1</ItemDescription>
                    </ItemContent>
                </Item>
            </ItemGroup>
            <Empty variant={ground}>
                <EmptyHeader>
                    <EmptyTitle>Niets gevonden</EmptyTitle>
                    <EmptyDescription>
                        Probeer een ander woord of kijk op ons menu.
                    </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                    <Button size="sm">Bekijk menu</Button>
                </EmptyContent>
            </Empty>
        </>
    );
}

export function CardsExample() {
    return (
        <>
            <div className="flex flex-col gap-space-20">
                <Signs ground="default" />
                <Card variant="tint">
                    <CardHeader>
                        <CardTitle>Spaarpunten</CardTitle>
                        <CardDescription>
                            Nog 40 punten tot je korting.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Progress value={60}>
                            <ProgressLabel>60 punten</ProgressLabel>
                            <ProgressValue />
                        </Progress>
                    </CardContent>
                </Card>
            </div>
            <div className="flex flex-col gap-space-20 rounded-panel bg-primary-100 p-space-24 max-desktop:px-1.5">
                <Signs ground="white" />
                <Card>
                    <CardHeader>
                        <CardTitle>Bestelling 1234</CardTitle>
                        <CardDescription>Afhalen om 18:30</CardDescription>
                        <CardAction className="row-span-2 row-start-1">
                            <Button size="link" variant="link">
                                <span className="link-line">Wijzigen</span>
                            </Button>
                        </CardAction>
                    </CardHeader>
                    <Separator />
                    <CardContent>1× Kapsalon</CardContent>
                    <CardFooter>
                        <Button size="sm">Opnieuw bestellen</Button>
                    </CardFooter>
                </Card>
                <Card size="sm">
                    <CardTitle>Porties</CardTitle>
                    <ChartContainer className="max-h-50 w-full" config={CHART}>
                        <BarChart data={PORTIONS}>
                            <XAxis
                                axisLine={false}
                                dataKey="day"
                                tickLine={false}
                            />
                            <ChartTooltip content={<ChartTooltipContent />} />
                            <Bar
                                dataKey="amount"
                                fill="var(--color-amount)"
                                radius={8}
                            />
                        </BarChart>
                    </ChartContainer>
                </Card>
                <div className="flex gap-space-14">
                    <AspectRatio className="w-1/3" ratio={4 / 3}>
                        <Skeleton className="size-full" />
                    </AspectRatio>
                    <div className="flex flex-1 flex-col gap-space-10">
                        <Skeleton className="h-size-28 w-2/3" />
                        <Skeleton className="h-size-20" />
                    </div>
                </div>
            </div>
        </>
    );
}

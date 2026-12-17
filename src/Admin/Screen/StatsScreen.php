<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\SalesExportInput;
use App\Admin\Action\SalesRangeInput;
use App\Admin\Actor\AdminRole;
use App\Admin\Report\DocumentFormat;
use App\Admin\Report\SalesReportSnapshot;
use App\Order\OrderStats;
use App\Order\OrderStatsCompiler;

final class StatsScreen extends AbstractMenuScreen
{
    public function __construct(private readonly OrderStatsCompiler $stats)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Stats;
    }

    public function build(ScreenRequest $request): Screen
    {
        $requested = StatsPeriod::fromArgument($request->argument);
        $period = $this->allows($request, $requested) ? $requested : StatsPeriod::Today;
        $today = self::today();
        $through = $today;
        $days = $period->days();
        $from = $days !== null ? $today->modify(sprintf('-%d days', $days - 1)) : null;

        $argument = $period->value;
        if ($period === StatsPeriod::Custom) {
            $dates = preg_split('/[\s.]+/', trim($request->argument), -1, PREG_SPLIT_NO_EMPTY) ?: [];
            try {
                $range = SalesRangeInput::parse($dates[0] ?? '', count($dates) === 2 ? $dates[1] : '');
            } catch (InvalidAdminActionInput) {
                return $this->menu(Icon::Stats, __('Verkoopcijfers · Periode kiezen', 'minomarkt'), [new ScreenSection(null, [
                    ScreenLine::text(__('Stuur een begin- en einddatum in de volgorde jaar-maand-dag. De einddatum telt mee.', 'minomarkt')),
                    new ScreenLine([TextSpan::code('/cijfers ' . $today->modify('-6 days')->format('Y-m-d') . ' ' . $today->format('Y-m-d'))]),
                ])], [new ButtonRow([Button::action(__('Datums invullen', 'minomarkt'), AdminActionKey::SalesRange)])], $this->homeRow($this->route()));
            }

            $from = $range->from;
            $through = $range->through;
            $days = (int) $from->diff($through)->days + 1;
            $argument = $range->argument();
        }

        $current = $from !== null ? $this->stats->forRange($from, $through->modify('+1 day')) : $this->stats->allTime();
        $title = sprintf('%s · %s', __('Verkoopcijfers', 'minomarkt'), $from !== null ? PlainText::dateSpan($from, $through) : $period->label());
        $rows = [];

        $tabs = array_values(array_filter(StatsPeriod::cases(), fn (StatsPeriod $candidate): bool => $this->allows($request, $candidate)));
        if (count($tabs) > 1) {
            $rows[] = new ButtonRow(array_map(
                static fn (StatsPeriod $tab): Button => $tab === StatsPeriod::Custom
                    ? Button::action($tab->label(), AdminActionKey::SalesRange, tone: $tab === $period ? ButtonTone::Primary : ButtonTone::Neutral)
                    : Button::navigate($tab->label(), ScreenRoute::Stats, $tab->value, 0, $tab === $period ? ButtonTone::Primary : ButtonTone::Neutral),
                $tabs,
            ));
        }

        $rows[] = new ButtonRow([
            Button::navigate(Icon::Morning->label(__('Ochtendrapport', 'minomarkt')), ScreenRoute::MorningReport),
            Button::navigate(Icon::Evening->label(__('Dagrapport', 'minomarkt')), ScreenRoute::EveningReport),
        ]);
        $rows[] = new ButtonRow(array_values(array_filter([
            Button::navigate(Icon::Review->label(__('Beoordelingen', 'minomarkt')), ScreenRoute::Reviews),
            $request->actor->role?->atLeast(AdminRole::Owner) === true ? Button::navigate(Icon::Points->label(__('Mino Punten', 'minomarkt')), ScreenRoute::PointsStats) : null,
            $request->actor->role?->atLeast(AdminRole::Owner) === true ? Button::navigate(Icon::Stats->label(__('Analyse', 'minomarkt')), ScreenRoute::Analytics) : null,
        ])));
        $navigation = $this->refreshRow($request, ScreenRoute::Home, $argument);

        if ($current->isEmpty()) {
            $sections = [new ScreenSection(null, [
                self::emptyLine(sprintf(__('Er zijn geen bestellingen %s.', 'minomarkt'), $period->phrase())),
            ])];

            return $this->report($request, $period, $title, $sections, $rows, $navigation);
        }

        $summary = [
            StatsLines::headline($current),
            StatsLines::paymentStatus($current),
            ScreenLine::text($period === StatsPeriod::AllTime
                ? __('Alle bestellingen in de bestelgeschiedenis.', 'minomarkt')
                : __('Periode op basis van de geplande afhaaldatum.', 'minomarkt')),
        ];
        if ($period === StatsPeriod::Today) {
            array_push($summary, ...StatsLines::intradayComparison($this->stats, self::now()));
        } elseif ($from !== null && $days !== null) {
            $summary[] = $this->comparison($period, $current, $from, $days);
        }
        $sections = [new ScreenSection(null, $summary)];

        if ($period === StatsPeriod::Week && $from !== null && $days !== null) {
            $sections[] = new ScreenSection(__('Bestellingen en omzet per dag', 'minomarkt'), StatsLines::barLines($current, $from, $days));
        }

        $top = StatsLines::topSection($current);
        if ($top !== null) {
            $sections[] = $top;
        }

        $detail = StatsLines::detailSection($current, true);
        if ($detail !== null) {
            $sections[] = $detail;
        }

        return $this->report($request, $period, $title, $sections, $rows, $navigation);
    }

    /**
     * @param list<ScreenSection> $sections
     * @param list<ButtonRow>     $rows
     */
    private function report(ScreenRequest $request, StatsPeriod $period, string $title, array $sections, array $rows, ButtonRow $navigation): Screen
    {
        if ($request->actor->platform !== null) {
            $snapshot = SalesReportSnapshot::capture($request->actor, $period->minRole(), $title, time(), $sections);
            $token = $snapshot->store();
            if ($token !== null) {
                $rows[] = new ButtonRow(array_map(
                    static fn (DocumentFormat $format): Button => Button::action(
                        $format->label(),
                        AdminActionKey::SalesExport,
                        (new SalesExportInput($format, $token))->argument(),
                    ),
                    DocumentFormat::cases(),
                ));
            }
        }

        return $this->menu(Icon::Stats, $title, $sections, $rows, $navigation);
    }

    private function allows(ScreenRequest $request, StatsPeriod $period): bool
    {
        return $request->actor->role?->atLeast($period->minRole()) === true;
    }

    private function comparison(StatsPeriod $period, OrderStats $current, \DateTimeImmutable $from, int $days): ScreenLine
    {
        $previousFrom = $from->modify(sprintf('-%d days', $days));

        return StatsLines::periodComparisonLine(
            $current,
            $this->stats->forRange($previousFrom, $from),
            $period === StatsPeriod::Week ? __('week ervoor', 'minomarkt') : sprintf(__('%d dagen ervoor', 'minomarkt'), $days),
        );
    }
}

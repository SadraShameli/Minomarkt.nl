<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Core\Config\OptionsRepository;
use App\Reports\LoyaltyCustomerBalance;
use App\Reports\LoyaltyCustomerExpiry;
use App\Reports\LoyaltyStats;
use App\Reports\LoyaltyStatsCompiler;
use App\Reports\LoyaltyTypeTotal;

final class PointsStatsScreen extends AbstractMenuScreen
{
    public const DEFAULT_DAYS = 30;

    public const MAX_DAYS = 365;

    private const string EXPIRY_PREFIX = 'e';

    private const int EXPIRY_DAYS = 30;

    /** @var list<int> */
    private const DAY_OPTIONS = [7, 30, 90];

    private const CUSTOMER_BUTTONS_PER_ROW = 3;

    private const MAX_BUTTON_NAME_LENGTH = 18;

    private const MAX_LINE_NAME_LENGTH = 32;

    public function __construct(private readonly LoyaltyStatsCompiler $compiler)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::PointsStats;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public static function clampDays(int $days): int
    {
        return max(1, min(self::MAX_DAYS, $days));
    }

    public function build(ScreenRequest $request): Screen
    {
        $argument = trim($request->argument);
        $expiry = str_starts_with($argument, self::EXPIRY_PREFIX);
        $period = $expiry ? substr($argument, strlen(self::EXPIRY_PREFIX)) : $argument;
        $days = ctype_digit($period) ? self::clampDays((int) $period) : self::DEFAULT_DAYS;
        if ($expiry) {
            return $this->expiry($request, $days);
        }

        $today = self::today();
        $stats = $this->compiler->compile($today->modify(sprintf('-%d days', $days - 1)));
        $loyalty = OptionsRepository::instance()->loyalty();

        $sections = [
            new ScreenSection(PlainText::dateSpan($stats->since, $today), self::periodLines($stats)),
            new ScreenSection(__('Punten op klantaccounts', 'minomarkt'), self::outstandingLines($stats, $loyalty->pointValue(), $loyalty->isEnabled())),
        ];

        if ($stats->topCustomers !== []) {
            $sections[] = new ScreenSection(__('Klanten met de meeste punten', 'minomarkt'), array_map(self::customerLine(...), $stats->topCustomers));
        }

        $rows = [];
        foreach (array_chunk($stats->topCustomers, self::CUSTOMER_BUTTONS_PER_ROW) as $chunk) {
            $rows[] = new ButtonRow(array_map(
                static fn (LoyaltyCustomerBalance $customer): Button => Button::navigate(
                    Icon::Customer->label(PlainText::truncate($customer->displayName, self::MAX_BUTTON_NAME_LENGTH)),
                    ScreenRoute::Customer,
                    CustomerLookupScreen::profileArgument($customer->userId),
                ),
                $chunk,
            ));
        }

        $rows[] = new ButtonRow(array_map(
            static fn (int $option): Button => $option === $days
                ? Button::disabled(sprintf(__('%d dagen', 'minomarkt'), $option))
                : Button::navigate(sprintf(__('%d dagen', 'minomarkt'), $option), ScreenRoute::PointsStats, (string) $option),
            self::DAY_OPTIONS,
        ));
        $rows[] = new ButtonRow([Button::navigate(
            Icon::Time->label(__('Vervalt binnenkort', 'minomarkt')),
            $this->route(),
            self::EXPIRY_PREFIX . $days,
        )]);

        return $this->menu(
            Icon::Points,
            __('Mino Punten', 'minomarkt'),
            $sections,
            $rows,
            $this->refreshRow($request, ScreenRoute::Stats, (string) $days),
            null,
            true,
        );
    }

    private function expiry(ScreenRequest $request, int $days): Screen
    {
        $until = self::today()->modify(sprintf('+%d days', self::EXPIRY_DAYS))->setTime(23, 59, 59);
        $report = $this->compiler->upcomingExpiry($until);
        $slice = PageSlice::of($report->customers, $request->page);
        $lines = array_map(static fn (LoyaltyCustomerExpiry $customer): ScreenLine => ScreenLine::text(sprintf(
            __('%1$s · %2$d punten · %3$s', 'minomarkt'),
            PlainText::truncate($customer->displayName, self::MAX_LINE_NAME_LENGTH),
            $customer->expiry->points,
            PlainText::dateTime($customer->expiry->at),
        ), Icon::Points), $slice->items);

        if ($lines === []) {
            $lines[] = self::emptyLine($report->expiryEnabled
                ? sprintf(__('Er zijn geen punten die binnen %d dagen vervallen.', 'minomarkt'), self::EXPIRY_DAYS)
                : __('Mino Punten hebben geen vervaldatum.', 'minomarkt'));
        }
        if ($report->unavailable > 0) {
            $lines[] = ScreenLine::text(sprintf(
                _n('Voor %d klant kon ik het verval niet bepalen.', 'Voor %d klanten kon ik het verval niet bepalen.', $report->unavailable, 'minomarkt'),
                $report->unavailable,
            ), Icon::Warning);
        }

        $rows = [];
        foreach (array_chunk($slice->items, self::CUSTOMER_BUTTONS_PER_ROW) as $chunk) {
            $rows[] = new ButtonRow(array_map(static fn (LoyaltyCustomerExpiry $customer): Button => Button::navigate(
                Icon::Customer->label(PlainText::truncate($customer->displayName, self::MAX_BUTTON_NAME_LENGTH)),
                ScreenRoute::Customer,
                CustomerLookupScreen::pointsArgument($customer->userId),
            ), $chunk));
        }

        $argument = self::EXPIRY_PREFIX . $days;

        return $this->menu(
            Icon::Points,
            __('Vervallende Mino Punten', 'minomarkt'),
            [new ScreenSection(sprintf(__('Eerstvolgend verval per klant t/m %s', 'minomarkt'), PlainText::date($until)), $lines)],
            $rows,
            new ButtonRow([
                self::backButton($this->route(), (string) $days),
                Button::navigate(Icon::Refresh->glyph(), $this->route(), $argument, $slice->page),
                self::homeButton(),
            ]),
            $slice->pagination($this->route(), $argument),
            true,
        );
    }

    /**
     * @return list<ScreenLine>
     */
    private static function periodLines(LoyaltyStats $stats): array
    {
        if ($stats->periodTotals === []) {
            return [self::emptyLine(__('Er zijn in deze periode geen punten bijgeboekt of afgeschreven.', 'minomarkt'))];
        }

        return array_map(
            static fn (LoyaltyTypeTotal $total): ScreenLine => new ScreenLine([
                new TextSpan($total->type->label() . ': '),
                TextSpan::bold(sprintf(_n('%s punt', '%s punten', abs($total->points), 'minomarkt'), self::signed($total->points))),
                new TextSpan(sprintf(_n(' (%d boeking)', ' (%d boekingen)', $total->entries, 'minomarkt'), $total->entries)),
            ]),
            $stats->periodTotals,
        );
    }

    /**
     * @return list<ScreenLine>
     */
    private static function outstandingLines(LoyaltyStats $stats, float $pointValue, bool $enabled): array
    {
        $lines = [new ScreenLine([
            TextSpan::bold(sprintf(__('%s punten', 'minomarkt'), number_format_i18n($stats->outstandingPoints))),
            new TextSpan(sprintf(
                _n(' ≈ %1$s · bij %2$d klant', ' ≈ %1$s · bij %2$d klanten', $stats->customersWithBalance, 'minomarkt'),
                PlainText::price($stats->outstandingPoints * $pointValue),
                $stats->customersWithBalance,
            )),
        ], Icon::Points)];

        if (!$enabled) {
            $lines[] = ScreenLine::text(__('Het spaarprogramma staat uit in wp-admin.', 'minomarkt'), Icon::Off);
        }

        if ($stats->unmigratedLedgers > 0) {
            $lines[] = ScreenLine::text(sprintf(
                _n('%d klant heeft nog een oud puntensaldo dat niet meetelt. Laat dit controleren.', '%d klanten hebben nog oude puntensaldi die niet meetellen. Laat dit controleren.', $stats->unmigratedLedgers, 'minomarkt'),
                $stats->unmigratedLedgers,
            ), Icon::Warning);
        }

        return $lines;
    }

    private static function customerLine(LoyaltyCustomerBalance $customer): ScreenLine
    {
        return new ScreenLine([
            new TextSpan(PlainText::truncate($customer->displayName, self::MAX_LINE_NAME_LENGTH) . ' · '),
            TextSpan::bold(number_format_i18n($customer->points)),
        ], Icon::Customer);
    }

    private static function signed(int $points): string
    {
        return ($points > 0 ? '+' : '') . number_format_i18n($points);
    }
}

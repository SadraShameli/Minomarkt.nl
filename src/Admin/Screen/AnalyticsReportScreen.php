<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Analytics\AnalyticsDigest;
use App\Analytics\PeriodGrain;
use App\ThirdParty\Notifications\Chat\ChatTopic;

final class AnalyticsReportScreen extends AbstractMenuScreen
{
    private ?AnalyticsDigest $digest = null;

    /**
     * @param \Closure(): AnalyticsDigest $digestFactory
     */
    public function __construct(private readonly \Closure $digestFactory)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Analytics;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function build(ScreenRequest $request): Screen
    {
        $today = self::today();
        $grain = PeriodGrain::fromArgument($request->argument);

        return $this->invokerOnly(
            AnalyticsLines::title($grain, $today),
            Icon::Stats,
            AnalyticsLines::sections($grain, $today, $this->digest()->reports($grain, $today)),
            [new ButtonRow(array_map(
                static fn (PeriodGrain $tab): Button => Button::navigate($tab->label(), ScreenRoute::Analytics, $tab->value, 0, $tab === $grain ? ButtonTone::Primary : ButtonTone::Neutral),
                PeriodGrain::cases(),
            ))],
            $this->refreshRow($request, ScreenRoute::Stats, $grain->value),
        );
    }

    /**
     * @return list<Screen>
     */
    public function broadcasts(): array
    {
        $today = self::today();

        return array_map(fn (PeriodGrain $grain): Screen => new Screen(
            route: $this->route(),
            title: AnalyticsLines::title($grain, $today),
            sections: AnalyticsLines::sections($grain, $today, $this->digest()->reports($grain, $today)),
            rows: [],
            delivery: new DeliveryOptions(Notify::Silent, false, ChatTopic::Reports),
            icon: Icon::Stats,
        ), PeriodGrain::dueOn($today));
    }

    private function digest(): AnalyticsDigest
    {
        return $this->digest ??= ($this->digestFactory)();
    }
}

<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\OrderStats;
use App\Order\OrderStatsCompiler;
use App\ThirdParty\Notifications\Chat\ChatTopic;

abstract class AbstractReportScreen extends AbstractMenuScreen
{
    public function __construct(protected readonly OrderStatsCompiler $stats)
    {
    }

    public function build(ScreenRequest $request): Screen
    {
        $today = self::today();

        return $this->invokerOnly(
            $this->title($today),
            $this->icon(),
            $this->sections($today, $this->stats->forDay($today)),
            $this->broadcastRows(),
            $this->homeRow(),
        );
    }

    public function broadcast(): Screen
    {
        $today = self::today();

        return new Screen(
            route: $this->route(),
            title: $this->title($today),
            sections: $this->sections($today, $this->stats->forDay($today)),
            rows: $this->broadcastRows(),
            delivery: new DeliveryOptions(Notify::Silent, false, ChatTopic::Reports),
            icon: $this->icon(),
        );
    }

    abstract protected function icon(): Icon;

    abstract protected function title(\DateTimeImmutable $today): string;

    /**
     * @return list<ScreenSection>
     */
    abstract protected function sections(\DateTimeImmutable $today, OrderStats $stats): array;

    /**
     * @return list<ButtonRow>
     */
    abstract protected function broadcastRows(): array;

    protected function comparison(OrderStats $stats, \DateTimeImmutable $today): ScreenLine
    {
        return StatsLines::comparisonLine(
            $stats,
            $this->stats->forDay($today->modify('-1 day')),
            $this->stats->forDay($today->modify('-7 days')),
            $today,
        );
    }
}

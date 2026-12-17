<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Admin\Screen\AdminScreen;
use App\Admin\Screen\AuditLogScreen;
use App\Admin\Screen\CouponsScreen;
use App\Admin\Screen\CustomerLookupScreen;
use App\Admin\Screen\DepositScreen;
use App\Admin\Screen\FormsScreen;
use App\Admin\Screen\HelpScreen;
use App\Admin\Screen\HomeScreen;
use App\Admin\Screen\OpenScreen;
use App\Admin\Screen\PickupAffectedOrdersScreen;
use App\Admin\Screen\PickupRescheduleSlotsScreen;
use App\Admin\Screen\OrderMoreScreen;
use App\Admin\Screen\OrderNotesScreen;
use App\Admin\Screen\PickupScreen;
use App\Admin\Screen\PickupSelectionScreen;
use App\Admin\Screen\PointsStatsScreen;
use App\Admin\Screen\PreordersScreen;
use App\Admin\Screen\PrintScreen;
use App\Admin\Screen\ReviewsStatusScreen;
use App\Admin\Screen\ScreenRegistry;
use App\Admin\Screen\SearchScreen;
use App\Admin\Screen\StatsScreen;
use App\Admin\Screen\StockScreen;
use App\Admin\Screen\SystemHealthScreen;
use App\Admin\Screen\TodayScreen;
use App\Admin\Screen\WhoScreen;
use App\Reports\LoyaltyStatsCompiler;
use App\ThirdParty\Woo\Reviews\ReviewStatusQuery;

final class AdminScreens
{
    public static function build(AdminServices $services): ScreenRegistry
    {
        return (new ScreenRegistry())
            ->register($services->notifications->orderCards)
            ->register(new OrderMoreScreen())
            ->register(new OrderNotesScreen())
            ->register(new HomeScreen($services->stats, $services->availability, $services->slots))
            ->register(new TodayScreen($services->stats))
            ->register(new OpenScreen())
            ->register(new SearchScreen($services->availability))
            ->register(new StockScreen($services->availability))
            ->register(new PickupScreen($services->slots, $services->closures))
            ->register(new PickupSelectionScreen())
            ->register(new PickupAffectedOrdersScreen($services->closures))
            ->register(new PickupRescheduleSlotsScreen($services->slots))
            ->register(new StatsScreen($services->stats))
            ->register(new AdminScreen($services->closures))
            ->register(new HelpScreen())
            ->register($services->morning)
            ->register($services->evening)
            ->register($services->analytics)
            ->register(new CustomerLookupScreen($services->customers))
            ->register(new FormsScreen($services->formEntries, assignees: $services->formAssignees))
            ->register(new CouponsScreen($services->coupons))
            ->register(new PrintScreen())
            ->register(new PointsStatsScreen(new LoyaltyStatsCompiler()))
            ->register(new PreordersScreen($services->preorders))
            ->register(new DepositScreen($services->deposits))
            ->register(new ReviewsStatusScreen(new ReviewStatusQuery()))
            ->register(new WhoScreen($services->notifications->administrators))
            ->register(new AuditLogScreen($services->auditLog))
            ->register(new SystemHealthScreen($services->registrars));
    }
}

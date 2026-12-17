<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Cli\ScreenPrinter;
use App\ThirdParty\Notifications\Notifications;
use App\ThirdParty\Printing\ReceiptRenderer;

final class AdminModule extends Module
{
    private ?AdminRuntime $runtime = null;

    public function __construct(private readonly ReceiptRenderer $receipts, private readonly GoogleComposition $google)
    {
    }

    public function boot(): void
    {
        $services = new AdminServices(new Notifications(), $this->google->analyticsSources(...));
        $services->availabilitySwitch->boot();
        $screens = AdminScreens::build($services);
        $actions = AdminActions::build($services, $this->receipts);
        ChatPlatforms::boot($services, $actions, $screens);
        $this->runtime = new AdminRuntime($services, $actions, $screens, new ScreenPrinter($screens, $services->executor));
    }

    public function runtime(): AdminRuntime
    {
        return $this->runtime ?? throw new ModuleNotBooted();
    }
}

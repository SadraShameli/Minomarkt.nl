<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Admin\Action\AdminActionRegistry;
use App\Admin\Screen\ScreenRegistry;
use App\Cli\ScreenPrinter;

final readonly class AdminRuntime
{
    public function __construct(
        public AdminServices $services,
        public AdminActionRegistry $actions,
        public ScreenRegistry $screens,
        public ScreenPrinter $printer,
    ) {
    }
}

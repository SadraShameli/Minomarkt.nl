<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Screen\ButtonTarget;

interface OffersSelectionScreen
{
    public function selectionTarget(ActionArguments $arguments): ?ButtonTarget;
}

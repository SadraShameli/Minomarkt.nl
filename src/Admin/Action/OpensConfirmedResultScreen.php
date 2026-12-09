<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Screen\ButtonTarget;

interface OpensConfirmedResultScreen
{
    public function resultTarget(AdminActionResult $result): ?ButtonTarget;
}

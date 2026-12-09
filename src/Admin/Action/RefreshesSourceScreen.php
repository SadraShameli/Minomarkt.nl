<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Screen\ButtonTarget;

interface RefreshesSourceScreen
{
    public function sourceScreen(AdminActionInput $input): ButtonTarget;
}

<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Screen\ChatSummary;

interface LoggedToStaffChat
{
    public function staffLogLine(AdminActionResult $result): ?ChatSummary;
}

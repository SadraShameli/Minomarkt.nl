<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;

interface ChatScreen
{
    public function route(): ScreenRoute;

    public function minRole(): AdminRole;

    public function touchesPersonalData(): bool;

    public function build(ScreenRequest $request): Screen;
}

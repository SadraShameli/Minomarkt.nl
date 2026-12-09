<?php

declare(strict_types=1);

namespace App\Admin\Command;

use App\Admin\Action\AdminActionKey;
use App\Admin\Screen\ScreenRoute;

final readonly class CommandTarget
{
    private function __construct(
        public ?ScreenRoute $route,
        public ?AdminActionKey $actionKey,
    ) {
    }

    public static function screen(ScreenRoute $route): self
    {
        return new self($route, null);
    }

    public static function action(AdminActionKey $key): self
    {
        return new self(null, $key);
    }

    public function target(): AdminActionKey|ScreenRoute
    {
        return $this->actionKey ?? $this->route ?? throw new \LogicException('A command target needs a screen route or an admin action.');
    }
}

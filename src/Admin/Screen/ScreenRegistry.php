<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final class ScreenRegistry
{
    /** @var array<string, ChatScreen> */
    private array $screens = [];

    public function register(ChatScreen $screen): self
    {
        $this->screens[$screen->route()->name] = $screen;

        return $this;
    }

    public function get(ScreenRoute $route): ?ChatScreen
    {
        return $this->screens[$route->name] ?? null;
    }
}

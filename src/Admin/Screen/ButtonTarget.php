<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;

final readonly class ButtonTarget
{
    private function __construct(
        public ?AdminActionKey $actionKey,
        public ?ScreenRoute $route,
        public string $argument,
        public int $page,
        public ?string $confirmationToken,
        public bool $isCancel,
        public bool $isDismiss = false,
    ) {
    }

    public static function action(AdminActionKey $key, string $argument = ''): self
    {
        return new self($key, null, $argument, 0, null, false);
    }

    public static function navigate(ScreenRoute $route, string $argument = '', int $page = 0): self
    {
        return new self(null, $route, $argument, max(0, $page), null, false);
    }

    public static function confirm(string $confirmationToken): self
    {
        return new self(null, null, '', 0, $confirmationToken, false);
    }

    public static function cancel(string $confirmationToken): self
    {
        return new self(null, null, '', 0, $confirmationToken, true);
    }

    public static function dismiss(): self
    {
        return new self(null, null, '', 0, null, false, true);
    }
}

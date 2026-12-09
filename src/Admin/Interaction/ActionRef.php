<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;
use App\Admin\Screen\ScreenRoute;

final readonly class ActionRef
{
    private function __construct(
        public ?AdminActionKey $actionKey,
        public ?ScreenRoute $route,
        public string $argument,
        public int $page,
        public ?string $confirmationToken,
        public bool $isCancel,
        public bool $isDismiss = false,
        public bool $fromOverlay = false,
    ) {
    }

    public static function forAction(AdminActionKey $key, string $argument = '', bool $fromOverlay = false): self
    {
        return new self($key, null, $argument, 0, null, false, false, $fromOverlay);
    }

    public static function forNavigation(ScreenRoute $route, string $argument = '', int $page = 0, bool $fromOverlay = false): self
    {
        return new self(null, $route, $argument, max(0, $page), null, false, false, $fromOverlay);
    }

    public static function forConfirm(string $token, bool $fromOverlay = false): self
    {
        return new self(null, null, '', 0, $token, false, false, $fromOverlay);
    }

    public static function forCancel(string $token, bool $fromOverlay = false): self
    {
        return new self(null, null, '', 0, $token, true, false, $fromOverlay);
    }

    public static function forDismiss(): self
    {
        return new self(null, null, '', 0, null, false, true, true);
    }
}

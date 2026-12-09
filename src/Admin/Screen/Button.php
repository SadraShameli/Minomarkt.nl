<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;

final readonly class Button
{
    private function __construct(
        public string $label,
        public ButtonKind $kind,
        public ButtonTone $tone,
        public ?ButtonTarget $target,
        public ?string $url,
        public ?string $copyText,
    ) {
    }

    public static function action(string $label, AdminActionKey $key, string $argument = '', ButtonTone $tone = ButtonTone::Neutral): self
    {
        return new self($label, ButtonKind::Action, $tone, ButtonTarget::action($key, $argument), null, null);
    }

    public static function navigate(string $label, ScreenRoute $route, string $argument = '', int $page = 0, ButtonTone $tone = ButtonTone::Neutral): self
    {
        return new self($label, ButtonKind::Navigate, $tone, ButtonTarget::navigate($route, $argument, $page), null, null);
    }

    public static function confirm(string $label, string $confirmationToken, ButtonTone $tone = ButtonTone::Positive): self
    {
        return new self($label, ButtonKind::Action, $tone, ButtonTarget::confirm($confirmationToken), null, null);
    }

    public static function cancel(string $label, string $confirmationToken): self
    {
        return new self($label, ButtonKind::Action, ButtonTone::Neutral, ButtonTarget::cancel($confirmationToken), null, null);
    }

    public static function dismiss(string $label): self
    {
        return new self($label, ButtonKind::Action, ButtonTone::Neutral, ButtonTarget::dismiss(), null, null);
    }

    public static function url(string $label, string $url): self
    {
        return new self($label, ButtonKind::Url, ButtonTone::Neutral, null, $url, null);
    }

    public static function copyText(string $label, string $value): self
    {
        return new self($label, ButtonKind::CopyText, ButtonTone::Neutral, null, null, $value);
    }

    public static function disabled(string $label): self
    {
        return new self($label, ButtonKind::Disabled, ButtonTone::Neutral, null, null, null);
    }
}

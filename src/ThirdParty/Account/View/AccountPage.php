<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\PanelTone;
use Timber\Timber;

final readonly class AccountPage
{
    /**
     * @param array<string, mixed> $context
     */
    public function __construct(
        private string $template,
        private array $context,
        private SectionHeading $heading,
        private PanelTone $tone,
        private ?SectionDrawing $drawing,
    ) {
    }

    public function render(AccountNavigation $navigation): string
    {
        return (string) Timber::compile($this->template, [
            ...$this->context,
            'heading' => $this->heading->toArray(),
            'tone' => $this->tone->value,
            'drawing' => $this->drawing?->value,
            'navigation' => $navigation,
        ]);
    }

    public function piece(string $place): string
    {
        return (string) Timber::compile($this->template, [...$this->context, 'piece' => $place]);
    }
}

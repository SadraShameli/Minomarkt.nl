<?php

declare(strict_types=1);

namespace App\Admin\Action;

final readonly class ActionArguments
{
    /**
     * @param array<string, string> $parameters
     */
    public function __construct(
        public string $argument = '',
        public array $parameters = [],
    ) {
    }

    public function parameter(string $name): string
    {
        return $this->parameters[$name] ?? '';
    }
}

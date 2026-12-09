<?php

declare(strict_types=1);

namespace App\Admin\Command;

final readonly class CommandInvocation
{
    /**
     * @param list<CommandParameter> $parameters
     * @param list<string>           $words
     */
    public function __construct(
        public CommandTarget $target,
        public array $parameters,
        public array $words,
        public string $usage,
    ) {
    }
}

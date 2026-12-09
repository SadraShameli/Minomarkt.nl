<?php

declare(strict_types=1);

namespace App\Admin\Command;

final readonly class CommandParameter
{
    /**
     * @param list<string> $choices
     */
    public function __construct(
        public string $name,
        public CommandParameterType $type,
        public bool $required,
        public array $choices = [],
        public string $description = '',
    ) {
        if (preg_match(CommandDescriptor::NAME_PATTERN, $name) !== 1) {
            throw new \InvalidArgumentException(sprintf('Invalid command parameter name "%s".', $name));
        }

        if (mb_strlen($description) > CommandDescriptor::MAX_DESCRIPTION_LENGTH) {
            throw new \InvalidArgumentException(sprintf('Command parameter "%s" description is too long.', $name));
        }

        if (count($choices) > CommandDescriptor::MAX_CHOICES || ($type === CommandParameterType::Choice && $choices === [])) {
            throw new \InvalidArgumentException(sprintf('Command parameter "%s" has an invalid choice list.', $name));
        }
    }
}

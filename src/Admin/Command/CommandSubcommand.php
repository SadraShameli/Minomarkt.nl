<?php

declare(strict_types=1);

namespace App\Admin\Command;

final readonly class CommandSubcommand
{
    /**
     * @param list<CommandParameter> $parameters
     */
    public function __construct(
        public string $name,
        public string $description,
        public CommandTarget $target,
        public array $parameters = [],
    ) {
        if (preg_match(CommandDescriptor::NAME_PATTERN, $name) !== 1) {
            throw new \InvalidArgumentException(sprintf('Invalid subcommand name "%s".', $name));
        }

        $length = mb_strlen($description);
        if ($length < 1 || $length > CommandDescriptor::MAX_DESCRIPTION_LENGTH) {
            throw new \InvalidArgumentException(sprintf('Subcommand "%s" needs a description of 1 to %d characters.', $name, CommandDescriptor::MAX_DESCRIPTION_LENGTH));
        }

        CommandDescriptor::assertParameters($name, $parameters);
    }

    public function usage(): string
    {
        return implode(' ', [$this->name, ...CommandDescriptor::parameterUsages($this->parameters)]);
    }
}

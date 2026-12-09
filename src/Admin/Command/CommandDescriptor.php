<?php

declare(strict_types=1);

namespace App\Admin\Command;

use App\Admin\Actor\AdminRole;

final readonly class CommandDescriptor
{
    public const NAME_PATTERN = '/^[a-z0-9_]{1,32}$/';

    public const MAX_DESCRIPTION_LENGTH = 100;

    public const MAX_PARAMETERS = 25;

    public const MAX_CHOICES = 25;

    /**
     * @param list<CommandParameter>  $parameters
     * @param list<string>            $legacyAliases
     * @param list<CommandSubcommand> $subcommands
     */
    public function __construct(
        public CommandKey $key,
        public string $name,
        public string $description,
        public CommandSection $section,
        public AdminRole $minRole,
        public CommandTarget $target,
        public array $parameters = [],
        public bool $ephemeralInGroup = true,
        public array $legacyAliases = [],
        public array $subcommands = [],
    ) {
        foreach ([$name, ...$legacyAliases] as $candidate) {
            if (preg_match(self::NAME_PATTERN, $candidate) !== 1) {
                throw new \InvalidArgumentException(sprintf('Invalid command name "%s".', $candidate));
            }
        }

        $length = mb_strlen($description);
        if ($length < 1 || $length > self::MAX_DESCRIPTION_LENGTH) {
            throw new \InvalidArgumentException(sprintf('Command "%s" needs a description of 1 to %d characters.', $name, self::MAX_DESCRIPTION_LENGTH));
        }

        self::assertParameters($name, $parameters);
        $this->assertSubcommands();
    }

    /**
     * @param list<CommandParameter> $parameters
     */
    public static function assertParameters(string $name, array $parameters): void
    {
        if (count($parameters) > self::MAX_PARAMETERS) {
            throw new \InvalidArgumentException(sprintf('Command "%s" declares too many parameters.', $name));
        }

        $optionalSeen = false;
        foreach ($parameters as $parameter) {
            if ($parameter->required && $optionalSeen) {
                throw new \InvalidArgumentException(sprintf('Command "%s" lists a required parameter after an optional one.', $name));
            }
            $optionalSeen = $optionalSeen || !$parameter->required;
        }
    }

    /**
     * @param list<CommandParameter> $parameters
     * @return list<string>
     */
    public static function parameterUsages(array $parameters): array
    {
        return array_map(
            static fn (CommandParameter $parameter): string => $parameter->required ? $parameter->name : '[' . $parameter->name . ']',
            $parameters,
        );
    }

    public function answersTo(string $name): bool
    {
        return $this->name === $name || $this->isLegacyAlias($name);
    }

    public function isLegacyAlias(string $name): bool
    {
        return in_array(strtolower(ltrim($name, '/')), $this->legacyAliases, true);
    }

    public function legacyHint(string $alias): string
    {
        return sprintf(__('Gebruik voortaan /%1$s. De oude opdracht /%2$s verdwijnt binnenkort.', 'minomarkt'), $this->name, strtolower(ltrim($alias, '/')));
    }

    /**
     * @param list<string> $words
     */
    public function invocation(array $words): CommandInvocation
    {
        $first = strtolower($words[0] ?? '');

        foreach ($this->subcommands as $subcommand) {
            if ($subcommand->name === $first) {
                return new CommandInvocation(
                    $subcommand->target,
                    $subcommand->parameters,
                    array_values(array_slice($words, 1)),
                    '/' . $this->name . ' ' . $subcommand->usage(),
                );
            }
        }

        return new CommandInvocation($this->target, $this->parameters, $words, $this->usage());
    }

    public function assertTargetRole(CommandTarget $target, AdminRole $targetRole): void
    {
        $consistent = $target->target() === $this->target->target()
            ? $targetRole === $this->minRole
            : $targetRole->atLeast($this->minRole);

        if (!$consistent) {
            throw new \LogicException(sprintf(
                'Command "%s" declares role %s, but its target %s requires %s.',
                $this->name,
                $this->minRole->value,
                $target->target()->name,
                $targetRole->value,
            ));
        }
    }

    public function usage(): string
    {
        if ($this->subcommands !== []) {
            return sprintf('/%s [%s]', $this->name, implode('|', array_map(
                static fn (CommandSubcommand $subcommand): string => $subcommand->usage(),
                $this->subcommands,
            )));
        }

        return implode(' ', ['/' . $this->name, ...self::parameterUsages($this->parameters)]);
    }

    private function assertSubcommands(): void
    {
        if ($this->subcommands === []) {
            return;
        }

        if ($this->parameters !== []) {
            throw new \InvalidArgumentException(sprintf('Command "%s" has subcommands, so it cannot declare its own parameters.', $this->name));
        }

        $names = [];
        $coversDefault = false;
        foreach ($this->subcommands as $subcommand) {
            if (isset($names[$subcommand->name])) {
                throw new \InvalidArgumentException(sprintf('Command "%s" repeats subcommand "%s".', $this->name, $subcommand->name));
            }

            $names[$subcommand->name] = true;
            $coversDefault = $coversDefault || $subcommand->target->target() === $this->target->target();
        }

        if (!$coversDefault) {
            throw new \InvalidArgumentException(sprintf('Command "%s" needs a subcommand for its default target.', $this->name));
        }
    }
}

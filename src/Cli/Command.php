<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Actor\ActorIdentity;
use App\Admin\Audit\AuditLogEntry;
use App\Admin\Audit\PostTypeAuditLogWriter;
use App\Cli\Actor\CliActorResolver;

abstract class Command
{
    protected string $name;

    protected string $shortDesc;

    /**
     * @param list<string>            $args
     * @param array<string, string|bool> $assoc
     */
    abstract public function handle(array $args, array $assoc): void;

    final public function name(): string
    {
        return $this->name;
    }

    final public function register(): void
    {
        \WP_CLI::add_command($this->name, [$this, 'handle'], [
            'shortdesc' => $this->shortDesc,
        ]);
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    protected function actor(array $assoc): ActorIdentity
    {
        return CliActorResolver::resolve($assoc);
    }

    protected function audit(AuditLogEntry $entry): void
    {
        (new PostTypeAuditLogWriter())->record($entry);
    }
}

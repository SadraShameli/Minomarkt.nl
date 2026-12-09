<?php

declare(strict_types=1);

namespace App\Core\Composition;

final class ModuleRegistry
{
    /** @var list<Module> */
    private array $modules = [];

    public function register(Module $module): self
    {
        $this->modules[] = $module;

        return $this;
    }

    public function boot(): void
    {
        foreach ($this->modules as $module) {
            $module->boot();
        }
    }
}

<?php

declare(strict_types=1);

namespace App\Admin\Action\Forms;

use App\Admin\Actor\Administrator;
use App\Admin\Actor\AdministratorRegistry;

final readonly class FormAssignees
{
    public function __construct(private AdministratorRegistry $administrators = new AdministratorRegistry())
    {
    }

    /** @return array<string, Administrator> */
    public function all(): array
    {
        $choices = [];
        foreach ($this->administrators->all() as $administrator) {
            $choices[self::key($administrator)] ??= $administrator;
        }

        return $choices;
    }

    public function find(string $key): ?Administrator
    {
        return $this->all()[$key] ?? null;
    }

    public function revalidate(string $key): ?Administrator
    {
        $this->administrators->flush();

        return $this->find($key);
    }

    public static function key(Administrator $administrator): string
    {
        return hash('sha256', $administrator->id);
    }

    public static function label(Administrator $administrator): string
    {
        return $administrator->displayName !== '' ? $administrator->displayName : $administrator->role->label();
    }
}

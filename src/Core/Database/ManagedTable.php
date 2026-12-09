<?php

declare(strict_types=1);

namespace App\Core\Database;

abstract class ManagedTable
{
    private bool $installed = false;

    abstract protected function tableSuffix(): string;

    abstract protected function schemaOption(): string;

    abstract protected function schemaVersion(): int;

    abstract protected function createTableSql(): string;

    abstract protected function storageFailure(): \RuntimeException;

    final public function install(): void
    {
        if ($this->installed) {
            return;
        }
        $option = $this->schemaOption();
        $target = $this->schemaVersion();
        $version = (int) get_option($option, 0);
        if ($version > $target) {
            throw $this->storageFailure();
        }
        if ($version !== $target) {
            global $wpdb;

            if ($wpdb->query($this->createTableSql()) === false || (!update_option($option, $target, false) && (int) get_option($option, 0) !== $target)) {
                throw $this->storageFailure();
            }
        }
        $this->installed = true;
    }

    final protected function table(): string
    {
        global $wpdb;

        return $wpdb->prefix . $this->tableSuffix();
    }
}

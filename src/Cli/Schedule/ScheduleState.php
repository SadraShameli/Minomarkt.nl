<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

final class ScheduleState
{
    private const string OPTION = 'mino_schedule_last_runs';

    private const string COMMAND_PREFIX = 'mino_schedule_run_v1_';

    private const string SUCCESS_PREFIX = 'mino_schedule_success_';

    private const string DELIVERY_PREFIX = 'mino_schedule_delivery_';

    private const string AUTOLOAD = 'no';

    public function lastRun(string $command): ?\DateTimeImmutable
    {
        $raw = $this->read(self::commandKey($command), $command);
        if ($raw !== null) {
            $record = ScheduleRunRecord::decode($raw);
            if ($record === null) {
                throw ScheduleStateUnavailable::reading($command);
            }

            return (new \DateTimeImmutable('@' . $record->claimedAt))->setTimezone(wp_timezone());
        }

        $legacy = $this->read(self::OPTION, $command);
        $stored = $legacy !== null ? maybe_unserialize($legacy) : [];
        if (!is_array($stored) || (isset($stored[$command]) && !is_int($stored[$command]))) {
            throw ScheduleStateUnavailable::reading($command);
        }
        $timestamp = $stored[$command] ?? null;

        return $timestamp === null ? null : (new \DateTimeImmutable('@' . $timestamp))->setTimezone(wp_timezone());
    }

    public function claim(string $command, \DateTimeImmutable $at): ScheduleRunRecord
    {
        $record = new ScheduleRunRecord($at->getTimestamp());
        $this->write($command, $record);

        return $record;
    }

    public function complete(string $command, ScheduleRunRecord $claim, CommandRunResult $result, \DateTimeImmutable $at): void
    {
        $this->write($command, $claim->finished($result, $at));
        if ($result->succeeded()) {
            update_option(self::SUCCESS_PREFIX . hash('sha256', $command), $at->getTimestamp(), false);
        }
    }

    public function lastSuccess(string $command): ?\DateTimeImmutable
    {
        $timestamp = get_option(self::SUCCESS_PREFIX . hash('sha256', $command), 0);
        if (is_numeric($timestamp) && (int) $timestamp > 0) {
            return new \DateTimeImmutable('@' . (int) $timestamp);
        }

        $raw = $this->read(self::commandKey($command), $command);
        $last = $raw !== null ? ScheduleRunRecord::decode($raw) : null;

        return $last?->exitCode === 0 && $last->finishedAt !== null ? new \DateTimeImmutable('@' . $last->finishedAt) : null;
    }

    public static function markDelivery(string $command): void
    {
        update_option(self::DELIVERY_PREFIX . hash('sha256', $command), time(), false);
    }

    public function lastDelivery(string $command): ?\DateTimeImmutable
    {
        $timestamp = get_option(self::DELIVERY_PREFIX . hash('sha256', $command), 0);

        return is_numeric($timestamp) && (int) $timestamp > 0 ? new \DateTimeImmutable('@' . (int) $timestamp) : null;
    }

    public function failures(): int
    {
        global $wpdb;

        $records = $wpdb->get_col($wpdb->prepare('SELECT option_value FROM %i WHERE option_name LIKE %s', $wpdb->options, $wpdb->esc_like(self::COMMAND_PREFIX) . '%'));

        return count(array_filter($records, static fn (?string $record): bool => !in_array(ScheduleRunRecord::decode((string) $record)?->exitCode, [null, 0], true)));
    }

    private static function commandKey(string $command): string
    {
        return self::COMMAND_PREFIX . hash('sha256', $command);
    }

    private function read(string $key, string $command): ?string
    {
        global $wpdb;

        $raw = $wpdb->get_var($wpdb->prepare('SELECT option_value FROM %i WHERE option_name = %s', $wpdb->options, $key));
        if ($wpdb->last_error !== '' || ($raw !== null && !is_string($raw))) {
            throw ScheduleStateUnavailable::reading($command);
        }

        return $raw;
    }

    private function write(string $command, ScheduleRunRecord $record): void
    {
        global $wpdb;

        $key = self::commandKey($command);
        $value = wp_json_encode($record);
        if (!is_string($value) || $wpdb->query($wpdb->prepare(
            'INSERT INTO %i (option_name, option_value, autoload) VALUES (%s, %s, %s) ON DUPLICATE KEY UPDATE option_value = %s, autoload = %s',
            $wpdb->options,
            $key,
            $value,
            self::AUTOLOAD,
            $value,
            self::AUTOLOAD,
        )) === false) {
            throw ScheduleStateUnavailable::writing($command);
        }

        wp_cache_delete($key, 'options');
        wp_cache_delete('notoptions', 'options');
    }
}

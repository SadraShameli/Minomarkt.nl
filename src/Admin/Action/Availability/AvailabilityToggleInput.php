<?php

declare(strict_types=1);

namespace App\Admin\Action\Availability;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Screen\StockView;
use App\Product\Availability\AvailabilityTarget;

final readonly class AvailabilityToggleInput implements AdminActionInput
{
    private const SEPARATOR = '.';

    private const VERSION_PATTERN = '/^[0-9a-f]{0,6}$/';

    private const VERSION_LENGTH = 6;

    private const ON = '1';

    private const OFF = '0';

    private const UNTIL_TOMORROW = '2';

    public function __construct(
        public string $targetKey,
        public bool $available,
        public string $version,
        public StockView $view,
        public int $page,
        public bool $untilTomorrow = false,
    ) {
        if (!AvailabilityTarget::isKey($targetKey)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::AvailabilityToggle, 'targetKey');
        }

        if (preg_match(self::VERSION_PATTERN, $version) !== 1) {
            throw InvalidAdminActionInput::forField(AdminActionKey::AvailabilityToggle, 'version');
        }

        if ($page < 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::AvailabilityToggle, 'page');
        }

        if ($available && $untilTomorrow) {
            throw InvalidAdminActionInput::forField(AdminActionKey::AvailabilityToggle, 'untilTomorrow');
        }
    }

    public static function forTarget(AvailabilityTarget $target, bool $available, StockView $view, int $page = 0, bool $untilTomorrow = false): self
    {
        return new self($target->key(), $available, self::fingerprint($target), $view, max(0, $page), $untilTomorrow);
    }

    public static function fingerprint(AvailabilityTarget $target): string
    {
        $version = $target->version();

        return $version === '' ? '' : substr(md5($version), 0, self::VERSION_LENGTH);
    }

    public static function fromArgument(string $argument): self
    {
        [$key, $state, $version, $page, $view] = array_pad(explode(self::SEPARATOR, $argument, 5), 5, '');
        if (!in_array($state, [self::ON, self::OFF, self::UNTIL_TOMORROW], true) || !ctype_digit($page)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::AvailabilityToggle, 'argument');
        }

        return new self($key, $state === self::ON, $version, StockView::fromArgument($view), (int) $page, $state === self::UNTIL_TOMORROW);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $key = $data['targetKey'] ?? null;
        $available = $data['available'] ?? null;
        $version = $data['version'] ?? null;
        $view = $data['view'] ?? null;
        $page = $data['page'] ?? null;
        $untilTomorrow = $data['untilTomorrow'] ?? false;

        if (!is_string($key) || !is_bool($available) || !is_string($version) || !is_string($view) || !is_int($page) || !is_bool($untilTomorrow)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::AvailabilityToggle, 'input');
        }

        return new self($key, $available, $version, StockView::fromArgument($view), $page, $untilTomorrow);
    }

    public function argument(): string
    {
        return implode(self::SEPARATOR, [
            $this->targetKey,
            match (true) {
                $this->untilTomorrow => self::UNTIL_TOMORROW,
                $this->available => self::ON,
                default => self::OFF,
            },
            $this->version,
            (string) $this->page,
            $this->view->argument(),
        ]);
    }

    /**
     * @return array{targetKey: string, available: bool, version: string, view: string, page: int, untilTomorrow: bool}
     */
    public function jsonSerialize(): array
    {
        return [
            'targetKey' => $this->targetKey,
            'available' => $this->available,
            'version' => $this->version,
            'view' => $this->view->argument(),
            'page' => $this->page,
            'untilTomorrow' => $this->untilTomorrow,
        ];
    }
}

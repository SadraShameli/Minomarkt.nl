<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;

final readonly class OrderHint implements \JsonSerializable
{
    private const int MINUTES_AHEAD = 75;

    private const string CLOCK = 'H:i';

    /**
     * @param array<int, array{from: string, until: string}> $days
     */
    private function __construct(private array $days)
    {
    }

    /**
     * @param array<int, OpeningHoursDay> $openingDays
     */
    public static function build(array $openingDays): self
    {
        $pickup = OptionsRepository::instance()->pickup();
        $needed = $pickup->slotDurationMinutes() + $pickup->leadTimeMinutes();
        $days = [];
        foreach ($openingDays as $number => $day) {
            $close = $day->isOpen() ? \DateTimeImmutable::createFromFormat('!' . self::CLOCK, $day->close) : false;
            if ($close === false) {
                continue;
            }

            $until = $close->modify("-{$needed} minutes");
            $days[$number] = [
                'from' => $until->modify('-' . self::MINUTES_AHEAD . ' minutes')->format(self::CLOCK),
                'until' => $until->format(self::CLOCK),
            ];
        }

        return new self($days);
    }

    /**
     * @return array{days: array<int, array{from: string, until: string}>, todayText: string, tomorrowText: string}
     */
    public function jsonSerialize(): array
    {
        return [
            'days' => $this->days,
            'todayText' => __('Vandaag afhalen? Bestel dan voor %s.', 'minomarkt'),
            'tomorrowText' => __('Afhalen van %1$s tot %2$s. Bestel nu voor morgen.', 'minomarkt'),
        ];
    }
}

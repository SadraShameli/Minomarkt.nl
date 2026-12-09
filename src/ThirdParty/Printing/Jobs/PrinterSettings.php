<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\ThirdParty\Printing\ReceiptLayout;

final readonly class PrinterSettings
{
    public function __construct(public ReceiptLayout $layout, public string $stationId, public bool $automatic)
    {
    }

    public static function load(PrintStationStore $stations): self
    {
        $layout = ReceiptLayout::fromValue((string) get_option(PrinterOption::Layout->value, ReceiptLayout::Thermal->value));
        $stationId = (string) get_option(PrinterOption::Station->value, '');
        $station = $stations->find($stationId);
        if ($station === null || !$station->enabled || $station->layout !== $layout) {
            $stationId = '';
        }

        return new self($layout, $stationId, $stationId !== '' && (string) get_option(PrinterOption::Automatic->value, '0') === '1');
    }
}

<?php

declare(strict_types=1);

namespace App\Cli;

use App\Photos\AvifRecord;
use App\Photos\PhotoCopier;
use App\Photos\PhotoQueue;
use App\Photos\PhotoTally;
use App\Photos\StoredPhoto;

final class PhotosMakeCommand extends PhotosCommand
{
    private const string SECONDS_FLAG = 'seconds';

    private const string DRY_RUN_FLAG = 'dry-run';

    protected string $name = 'mino photos make';

    protected string $shortDesc = 'Maak de ontbrekende fotomaten en AVIF-kopieën. Stoppen mag altijd, een volgende keer gaat hij verder. --seconds=<n> stopt na n seconden, --dry-run telt alleen en schat de schijfruimte.';

    public function handle(array $args, array $assoc): void
    {
        if ((bool) \WP_CLI\Utils\get_flag_value($assoc, self::DRY_RUN_FLAG, false)) {
            $this->estimate();

            return;
        }

        $seconds = (int) \WP_CLI\Utils\get_flag_value($assoc, self::SECONDS_FLAG, 0);
        $this->whenFree(fn () => $this->make($seconds));
    }

    private function estimate(): void
    {
        $expected = new PhotoTally();
        $absent = 0;
        foreach (PhotoQueue::everyPhoto() as $photoId) {
            $photo = StoredPhoto::find($photoId);
            if ($photo === null) {
                ++$absent;
                continue;
            }
            $expected->expect($photo, AvifRecord::of($photoId));
        }

        \WP_CLI::log(sprintf('Nog te maken: %d fotomaten (ongeveer %s) en %d AVIF-kopieën (ongeveer %s).', $expected->widths, self::size($expected->widthBytes), $expected->avifs, self::size($expected->avifBytes)));
        $this->reportAbsent($absent);
        \WP_CLI::success(sprintf('Samen ongeveer %s schijfruimte. Er is niets gemaakt.', self::size($expected->bytes())));
    }

    private function make(int $seconds): void
    {
        $made = new PhotoTally();
        $copier = PhotoCopier::within($made, $seconds);
        $photoIds = PhotoQueue::everyPhoto();
        $absent = 0;
        $left = 0;
        foreach ($photoIds as $index => $photoId) {
            if (!$copier->hasTime()) {
                $left = count($photoIds) - $index;
                break;
            }
            $photo = StoredPhoto::find($photoId);
            if ($photo === null) {
                ++$absent;
                continue;
            }

            $before = $made->files();
            $bytesBefore = $made->bytes();
            $isDone = $this->complete($photo, $copier);
            if ($made->files() > $before) {
                \WP_CLI::log(sprintf('[%d/%d] %s: %d bestanden, %s', $index + 1, count($photoIds), wp_basename($photo->source), $made->files() - $before, self::size($made->bytes() - $bytesBefore)));
            }
            if (!$isDone) {
                $left = count($photoIds) - $index;
                break;
            }
        }

        $this->finish($made);
        \WP_CLI::log(sprintf('Gemaakt: %d fotomaten (%s) en %d AVIF-kopieën (%s). Bij %d bestanden was AVIF niet kleiner, daar blijft het gewone bestand.', $made->widths, self::size($made->widthBytes), $made->avifs, self::size($made->avifBytes), $made->larger));
        $this->reportAbsent($absent);
        $this->reportDisk($photoIds);
        $left > 0
            ? \WP_CLI::success(sprintf('Nog %d foto\'s te gaan. Start de opdracht opnieuw om verder te gaan.', $left))
            : \WP_CLI::success('Alle foto\'s zijn klaar.');
    }

    private function reportAbsent(int $absent): void
    {
        if ($absent > 0) {
            \WP_CLI::log(sprintf('Van %d foto\'s staat het origineel niet op deze server, die zijn overgeslagen.', $absent));
        }
    }

    /**
     * @param list<positive-int> $photoIds
     */
    private function reportDisk(array $photoIds): void
    {
        $total = new PhotoTally();
        foreach ($photoIds as $photoId) {
            $total->widthBytes += StoredPhoto::find($photoId)?->extraWidthBytes() ?? 0;
            $record = AvifRecord::of($photoId);
            $total->avifs += $record?->count() ?? 0;
            $total->avifBytes += $record?->bytes() ?? 0;
        }

        \WP_CLI::log(sprintf('Schijfruimte nu: fotomaten %s, %d AVIF-kopieën %s, samen %s.', self::size($total->widthBytes), $total->avifs, self::size($total->avifBytes), self::size($total->bytes())));
    }
}

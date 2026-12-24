<?php

declare(strict_types=1);

namespace App\Cli;

use App\Photos\PhotoCopier;
use App\Photos\PhotoQueue;
use App\Photos\PhotoTally;
use App\Photos\StoredPhoto;

final class PhotosQueueCommand extends PhotosCommand
{
    private const int SECONDS = 20;

    protected string $name = 'mino photos queue';

    protected string $shortDesc = 'Maak de fotomaten en AVIF-kopieën van nieuwe en vervangen foto\'s.';

    public function handle(array $args, array $assoc): void
    {
        $waiting = PhotoQueue::waiting();
        if ($waiting === []) {
            return;
        }

        $this->whenFree(fn () => $this->work($waiting));
    }

    /**
     * @param list<positive-int> $waiting
     */
    private function work(array $waiting): void
    {
        $made = new PhotoTally();
        $copier = PhotoCopier::within($made, self::SECONDS);
        foreach ($waiting as $photoId) {
            $photo = StoredPhoto::find($photoId);
            if ($photo === null) {
                PhotoQueue::remove($photoId);
                continue;
            }
            if (!$this->complete($photo, $copier)) {
                break;
            }
        }

        $this->finish($made);
        \WP_CLI::success(sprintf('Foto\'s: %d fotomaten en %d AVIF-kopieën gemaakt.', $made->widths, $made->avifs));
    }
}

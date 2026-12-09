<?php

declare(strict_types=1);

namespace App\Admin\Report;

use App\ThirdParty\Notifications\Chat\ChatDocument;

final readonly class DocumentRenderer
{
    private const WIDTH = 1080;
    private const PAGE_HEIGHT = 1528;
    private const MAX_PNG_HEIGHT = 12000;
    private const MARGIN = 72;
    private const TOP = 206;
    private const FOOTER = 76;
    private const AMOUNT_WIDTH = 205;
    private const DETAIL_INDENT = 57;
    private const BODY_SIZE = 21;
    private const SMALL_SIZE = 17;
    private const HEADING_SIZE = 24;
    private const TITLE_SIZE = 36;
    private const MAX_WORD_SEGMENT = 18;

    public function __construct(
        private string $fontDirectory,
        private string $paletteFile,
    ) {
    }

    public function render(ReportDocument $document, DocumentFormat $format): ChatDocument
    {
        if (!function_exists('imagettfbbox') || !function_exists('imagettftext') || !function_exists('imagepng')) {
            throw new DocumentRenderFailed('GD with FreeType and PNG support is required to render the document.');
        }

        $colors = DocumentColors::load($this->paletteFile);
        $lines = $this->layout($document->lines);
        $bytes = match ($format) {
            DocumentFormat::Pdf => $this->pdf($document, $lines, $colors),
            DocumentFormat::Png => $this->png($document, $lines, $colors),
        };
        $slug = trim((string) preg_replace('/[^a-z0-9-]+/i', '-', sanitize_title($document->filenameStem)), '-');

        return new ChatDocument(($slug !== '' ? $slug : 'mino') . '.' . $format->value, $format->mimeType(), $bytes);
    }

    /** @param list<DocumentLine> $lines */
    private function png(ReportDocument $document, array $lines, DocumentColors $colors): string
    {
        $height = self::TOP + self::FOOTER + array_sum(array_map(self::step(...), $lines));
        if ($height > self::MAX_PNG_HEIGHT) {
            throw new DocumentRenderFailed('The document is too tall for one PNG.');
        }

        $image = $this->draw($document, $lines, $colors, $height);
        ob_start();
        try {
            $ok = imagepng($image);
            $bytes = ob_get_contents();
        } finally {
            ob_end_clean();
        }

        if (!$ok || !is_string($bytes) || $bytes === '') {
            throw new DocumentRenderFailed('The PNG could not be encoded.');
        }

        return $bytes;
    }

    /** @param list<DocumentLine> $lines */
    private function pdf(ReportDocument $document, array $lines, DocumentColors $colors): string
    {
        $pdf = new \FPDF();
        $pdf->SetTitle($document->subtitle !== '' ? $document->title . ' · ' . $document->subtitle : $document->title, true);
        $pages = [[]];
        $height = self::TOP + self::FOOTER;
        foreach ($lines as $index => $line) {
            $next = $lines[$index + 1] ?? null;
            $needed = self::step($line) + ($line->kind->keepsNextLine() && $next !== null ? self::step($next) : 0);
            if ($height + $needed > self::PAGE_HEIGHT) {
                $pages[] = [];
                $height = self::TOP + self::FOOTER;
            }
            $pages[count($pages) - 1][] = $line;
            $height += self::step($line);
        }

        $number = 0;
        foreach ($pages as $page) {
            $file = tempnam(sys_get_temp_dir(), 'mino-report-');
            if ($file === false) {
                throw new DocumentRenderFailed('A temporary document page could not be created.');
            }
            try {
                ++$number;
                $image = $this->draw($document, $page, $colors, self::PAGE_HEIGHT, count($pages) > 1 ? sprintf('%d / %d', $number, count($pages)) : '');
                if (!imagepng($image, $file)) {
                    throw new DocumentRenderFailed('A PDF report page could not be encoded.');
                }
                $pdf->AddPage('P', 'A4');
                $pdf->Image($file, 0, 0, 210, 297, 'PNG');
            } catch (\Exception $error) {
                throw new DocumentRenderFailed('A document page could not be included in the PDF.', 0, $error);
            } finally {
                unlink($file);
            }
        }

        return $pdf->Output('S');
    }

    /** @param list<DocumentLine> $lines */
    private function draw(ReportDocument $document, array $lines, DocumentColors $colors, int $height, string $page = ''): \GdImage
    {
        if ($height < self::TOP + self::FOOTER) {
            throw new DocumentRenderFailed('The document page is too short.');
        }
        $image = imagecreatetruecolor(self::WIDTH, $height);
        if ($image === false) {
            throw new DocumentRenderFailed('A document image could not be created.');
        }

        $heading = $document->style === DocumentStyle::Sales ? $colors->accent : $colors->ink;
        imagefill($image, 0, 0, $colors->paper);
        $this->text($image, $document->brand, self::HEADING_SIZE, 114, $colors->ink, bold: true);
        $this->text($image, $document->title, self::TITLE_SIZE, 114, $heading, bold: true, right: true);
        if ($document->subtitle !== '') {
            $this->text($image, $document->subtitle, self::SMALL_SIZE, 155, $colors->muted, right: true);
        }
        if ($document->stamp !== '') {
            $this->text($image, $document->stamp, self::SMALL_SIZE, 155, $colors->muted);
        }
        imagefilledrectangle($image, self::MARGIN, 182, self::WIDTH - self::MARGIN, 184, $heading);

        $y = self::TOP;
        foreach ($lines as $line) {
            $y += self::step($line);
            $color = match ($line->kind) {
                DocumentLineKind::Heading => $heading,
                DocumentLineKind::Columns, DocumentLineKind::Detail => $colors->muted,
                default => $colors->ink,
            };
            $size = self::size($line->kind);
            $bold = $line->kind->emphasized();
            if ($line->kind === DocumentLineKind::Total) {
                imagefilledrectangle($image, self::MARGIN, $y - 38, self::WIDTH - self::MARGIN, $y - 36, $colors->ink);
            }
            if ($line->text !== '') {
                $this->text($image, $line->text, $size, $y, $color, bold: $bold, indent: self::indent($line->kind));
            }
            if ($line->amount !== '') {
                $this->text($image, $line->amount, $size, $y, $color, bold: $bold, right: true);
            }
            if ($line->kind === DocumentLineKind::Columns) {
                imageline($image, self::MARGIN, $y + 10, self::WIDTH - self::MARGIN, $y + 10, $colors->rule);
            }
        }
        if ($page !== '') {
            $this->text($image, $page, self::SMALL_SIZE, $height - 32, $colors->muted, right: true);
        }

        return $image;
    }

    /**
     * @param list<DocumentLine> $lines
     * @return list<DocumentLine>
     */
    private function layout(array $lines): array
    {
        $result = [];
        foreach ($lines as $line) {
            $leftWidth = self::WIDTH - self::MARGIN * 2 - self::indent($line->kind) - ($line->amount !== '' ? self::AMOUNT_WIDTH : 0);
            $wrapped = $this->wrap($line->text, self::size($line->kind), $line->kind->emphasized(), $leftWidth);
            if ($wrapped === [] && $line->amount !== '') {
                $result[] = $line;
            }
            foreach ($wrapped as $index => $text) {
                $result[] = new DocumentLine($text, $line->kind, $index === 0 ? $line->amount : '');
            }
        }

        return $result;
    }

    /** @return list<string> */
    private function wrap(string $text, int $size, bool $bold, int $available): array
    {
        $words = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $result = [];
        $line = '';
        foreach ($words as $word) {
            $segments = $this->width($word, $size, $bold) <= $available ? [$word] : mb_str_split($word, self::MAX_WORD_SEGMENT);
            foreach ($segments as $segment) {
                $candidate = $line !== '' ? $line . ' ' . $segment : $segment;
                if ($line !== '' && $this->width($candidate, $size, $bold) > $available) {
                    $result[] = $line;
                    $line = $segment;
                } else {
                    $line = $candidate;
                }
            }
        }
        if ($line !== '') {
            $result[] = $line;
        }

        return $result;
    }

    private function width(string $text, int $size, bool $bold): int
    {
        $box = imagettfbbox($size, 0, $this->font($bold), $text);
        if ($box === false) {
            throw new DocumentRenderFailed('The document font could not be measured.');
        }

        return max($box[0], $box[2], $box[4], $box[6]) - min($box[0], $box[2], $box[4], $box[6]);
    }

    private function text(\GdImage $image, string $text, int $size, int $baseline, int $color, bool $bold = false, bool $right = false, int $indent = 0): void
    {
        $x = $right ? self::WIDTH - self::MARGIN - $this->width($text, $size, $bold) : self::MARGIN + $indent;
        if (imagettftext($image, $size, 0, $x, $baseline, $color, $this->font($bold), $text) === false) {
            throw new DocumentRenderFailed('A document line could not be drawn.');
        }
    }

    private function font(bool $bold): string
    {
        return $this->fontDirectory . ($bold ? '/GeneralSans-Semibold.ttf' : '/GeneralSans-Medium.ttf');
    }

    private static function step(DocumentLine $line): int
    {
        return match ($line->kind) {
            DocumentLineKind::Heading, DocumentLineKind::Total => 56,
            DocumentLineKind::Detail => 32,
            default => 40,
        };
    }

    private static function size(DocumentLineKind $kind): int
    {
        return match ($kind) {
            DocumentLineKind::Heading, DocumentLineKind::Total => self::HEADING_SIZE,
            DocumentLineKind::Columns, DocumentLineKind::Detail => self::SMALL_SIZE,
            default => self::BODY_SIZE,
        };
    }

    private static function indent(DocumentLineKind $kind): int
    {
        return $kind === DocumentLineKind::Detail ? self::DETAIL_INDENT : 0;
    }
}

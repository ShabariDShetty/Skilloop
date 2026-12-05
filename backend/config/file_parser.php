<?php
/**
 * Skill Loop - Resume Document Text Extractor (PDF & DOCX)
 *
 * Extracts plain text from uploaded DOCX and text-based PDF files safely in PHP.
 * Never returns fabricated text if extraction fails.
 */

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'file_parser.php') {
    http_response_code(403);
    exit('Direct access forbidden.');
}

/**
 * Extract readable text from a DOCX file using ZipArchive + DOMDocument.
 */
function extractTextFromDocx(string $filePath): string
{
    if (!class_exists('ZipArchive')) {
        throw new RuntimeException('PHP ZipArchive extension is required to read DOCX files.');
    }

    $zip = new ZipArchive();
    if ($zip->open($filePath) !== true) {
        throw new RuntimeException('Unable to open DOCX archive. File may be corrupted.');
    }

    $xmlParts = ['word/document.xml'];
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $name = $zip->getNameIndex($i);
        if (is_string($name) && preg_match('/^word\/(header|footer)\d+\.xml$/', $name)) {
            $xmlParts[] = $name;
        }
    }

    $collected = [];
    foreach ($xmlParts as $part) {
        $xmlContent = $zip->getFromName($part);
        if ($xmlContent === false) {
            continue;
        }
        $dom = new DOMDocument();
        $prevUseErrors = libxml_use_internal_errors(true);
        $loaded = $dom->loadXML($xmlContent, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($prevUseErrors);

        if (!$loaded) {
            continue;
        }

        $paragraphs = $dom->getElementsByTagName('p');
        foreach ($paragraphs as $p) {
            $text = trim(preg_replace('/\s+/u', ' ', $p->textContent ?? '') ?? '');
            if ($text !== '') {
                $collected[] = $text;
            }
        }
    }

    $zip->close();

    return normalizeExtractedText(implode("\n", $collected));
}

/**
 * Extract readable text from a PDF file.
 * Checks Smalot\PdfParser (if Composer vendor exists), pdftotext CLI (if installed),
 * and falls back to a built-in pure-PHP PDF stream & text-operator parser.
 */
function extractTextFromPdf(string $filePath): string
{
    // 1. Optional Composer Smalot\PdfParser
    $autoload = dirname(__DIR__, 2) . '/vendor/autoload.php';
    if (is_file($autoload)) {
        require_once $autoload;
        if (class_exists('\Smalot\PdfParser\Parser')) {
            try {
                $parser = new \Smalot\PdfParser\Parser();
                $pdf = $parser->parseFile($filePath);
                $text = normalizeExtractedText($pdf->getText());
                if (isReadableResumeText($text)) {
                    return $text;
                }
            } catch (Throwable $e) {
                error_log('Smalot PdfParser fallback: ' . $e->getMessage());
            }
        }
    }

    // 2. Optional poppler pdftotext binary if available
    if (function_exists('shell_exec')) {
        $cmd = stripos(PHP_OS_FAMILY, 'Windows') !== false ? 'where pdftotext 2>NUL' : 'command -v pdftotext 2>/dev/null';
        $bin = trim((string) @shell_exec($cmd));
        if ($bin !== '') {
            $escaped = escapeshellarg($filePath);
            $raw = @shell_exec("pdftotext -layout {$escaped} -");
            if (is_string($raw)) {
                $text = normalizeExtractedText($raw);
                if (isReadableResumeText($text)) {
                    return $text;
                }
            }
        }
    }

    // 3. Built-in pure-PHP PDF stream extractor
    $content = @file_get_contents($filePath);
    if ($content === false || $content === '') {
        throw new RuntimeException('Unable to read uploaded PDF file.');
    }

    $chunks = [];
    if (preg_match_all('/<<(.*?)>>\s*stream\r?\n(.*?)\r?\nendstream/s', $content, $matches, PREG_SET_ORDER)) {
        foreach ($matches as $match) {
            $dict = $match[1];
            $streamData = $match[2];

            if (stripos($dict, '/FlateDecode') !== false && function_exists('gzuncompress')) {
                $decoded = @gzuncompress($streamData);
                if ($decoded === false) {
                    $decoded = @gzinflate($streamData);
                }
                if ($decoded === false && strlen($streamData) > 2) {
                    $decoded = @gzinflate(substr($streamData, 2));
                }
                if (is_string($decoded)) {
                    $streamData = $decoded;
                }
            }

            $extracted = parsePdfTextOperators($streamData);
            if ($extracted !== '') {
                $chunks[] = $extracted;
            }
        }
    }

    $text = normalizeExtractedText(implode("\n", $chunks));
    if (!isReadableResumeText($text)) {
        throw new RuntimeException(
            'Could not extract readable text from this PDF. It may be a scanned/image-only PDF or use custom font encoding. Please upload a text-based PDF or a DOCX file.'
        );
    }

    return $text;
}

/**
 * Parse PDF BT...ET blocks and Tj / TJ / ' / " text operators.
 */
function parsePdfTextOperators(string $stream): string
{
    if (strpos($stream, 'BT') === false && strpos($stream, 'Tj') === false && strpos($stream, 'TJ') === false) {
        return '';
    }

    $lines = [];
    if (!preg_match_all('/BT(.*?)ET/s', $stream, $btBlocks)) {
        $btBlocks = [[], [$stream]];
    }

    foreach ($btBlocks[1] as $block) {
        $blockLines = [];

        // Match TJ arrays: [(abc) -20 (def)] TJ
        if (preg_match_all('/\[(.*?)\]\s*TJ/s', $block, $tjArrays)) {
            foreach ($tjArrays[1] as $arrContent) {
                $linePart = '';
                if (preg_match_all('/\((?:\\\\.|[^\\\\)])*\)|<[0-9A-Fa-f\s]+>/', $arrContent, $tokens)) {
                    foreach ($tokens[0] as $token) {
                        if ($token[0] === '(') {
                            $linePart .= decodePdfLiteralString(substr($token, 1, -1));
                        } else {
                            $linePart .= decodePdfHexString(substr($token, 1, -1));
                        }
                    }
                }
                if (trim($linePart) !== '') {
                    $blockLines[] = $linePart;
                }
            }
        }

        // Match single Tj / ' / " operators: (text) Tj
        if (preg_match_all('/(?:\(((?:\\\\.|[^\\\\)])*)\)|<([0-9A-Fa-f\s]+)>)\s*(?:Tj|\'|")/', $block, $tjSingles, PREG_SET_ORDER)) {
            foreach ($tjSingles as $single) {
                $decoded = '';
                if (!empty($single[1])) {
                    $decoded = decodePdfLiteralString($single[1]);
                } elseif (!empty($single[2])) {
                    $decoded = decodePdfHexString($single[2]);
                }
                if (trim($decoded) !== '') {
                    $blockLines[] = $decoded;
                }
            }
        }

        if (!empty($blockLines)) {
            $lines[] = implode(' ', $blockLines);
        }
    }

    return implode("\n", $lines);
}

/**
 * Decode a PDF literal string escape sequence.
 */
function decodePdfLiteralString(string $str): string
{
    $str = str_replace(['\\n', '\\r', '\\t', '\\(', '\\)', '\\\\'], ["\n", "\r", "\t", '(', ')', '\\'], $str);
    $str = preg_replace_callback('/\\\\([0-7]{1,3})/', static function ($m) {
        return chr(octdec($m[1]));
    }, $str);
    return $str ?? '';
}

/**
 * Decode a PDF hex string (handles UTF-16BE BOM or ASCII).
 */
function decodePdfHexString(string $hex): string
{
    $clean = preg_replace('/\s+/', '', $hex);
    if ($clean === '' || strlen($clean) % 2 !== 0) {
        return '';
    }
    $bin = @hex2bin($clean);
    if ($bin === false) {
        return '';
    }
    if (substr($bin, 0, 2) === "\xFE\xFF" && function_exists('mb_convert_encoding')) {
        return (string) @mb_convert_encoding(substr($bin, 2), 'UTF-8', 'UTF-16BE');
    }
    return $bin;
}

/**
 * Normalize whitespace and remove non-printable control characters.
 */
function normalizeExtractedText(string $text): string
{
    $text = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', ' ', $text) ?? '';
    $text = str_replace(["\r\n", "\r"], "\n", $text);
    $lines = array_map(static fn($l) => trim(preg_replace('/[ \t]+/', ' ', $l) ?? ''), explode("\n", $text));
    $lines = array_values(array_filter($lines, static fn($l) => $l !== ''));
    return implode("\n", $lines);
}

/**
 * Verify that extracted text contains meaningful human-readable content.
 */
function isReadableResumeText(string $text): bool
{
    $len = strlen($text);
    if ($len < 30) {
        return false;
    }
    preg_match_all('/[A-Za-z0-9]/', $text, $alnum);
    $ratio = count($alnum[0]) / max(1, $len);
    return $ratio >= 0.45 && count($alnum[0]) >= 20;
}

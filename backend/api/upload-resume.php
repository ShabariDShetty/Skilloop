<?php
/**
 * GET / POST /backend/api/upload-resume.php
 * Validates PDF/DOCX uploads, stores safely, extracts real text, and saves to MySQL.
 */

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/file_parser.php';

initAppSession();
$method = requireMethod(['GET', 'POST']);
$userId = requireAuth();
$pdo = getDbConnection();

const MAX_UPLOAD_BYTES = 5242880; // 5 MB

try {
    if ($method === 'GET') {
        $stmt = $pdo->prepare(
            'SELECT upload_id, original_filename, LEFT(extracted_text, 400) AS extracted_preview,
                    CHAR_LENGTH(extracted_text) AS char_count, uploaded_at
             FROM uploaded_resumes
             WHERE user_id = :user_id
             ORDER BY uploaded_at DESC
             LIMIT 10'
        );
        $stmt->execute([':user_id' => $userId]);
        sendJson(['success' => true, 'uploads' => $stmt->fetchAll()]);
    }

    requireCsrfToken();

    if (!isset($_FILES['resume']) || !is_array($_FILES['resume'])) {
        sendJson(['success' => false, 'error' => 'Please select a PDF or DOCX resume file to upload.'], 422);
    }

    $file = $_FILES['resume'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $code = (int) ($file['error'] ?? -1);
        $msg = match ($code) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'Uploaded file exceeds the maximum allowed size of 5 MB.',
            UPLOAD_ERR_NO_FILE => 'No file was uploaded.',
            default => 'File upload failed. Please try again.',
        };
        sendJson(['success' => false, 'error' => $msg], 422);
    }

    $fileSize = (int) ($file['size'] ?? 0);
    if ($fileSize <= 0 || $fileSize > MAX_UPLOAD_BYTES) {
        sendJson(['success' => false, 'error' => 'Resume file must be between 1 byte and 5 MB.'], 422);
    }

    $originalName = basename((string) ($file['name'] ?? 'resume'));
    $originalName = preg_replace('/[^\w\-. ]+/u', '_', $originalName) ?: 'resume';
    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

    if (!in_array($ext, ['pdf', 'docx'], true)) {
        sendJson(['success' => false, 'error' => 'Only PDF (.pdf) and Word (.docx) files are permitted.'], 422);
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        sendJson(['success' => false, 'error' => 'Invalid upload source.'], 400);
    }

    // Verify real MIME type using finfo
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string) $finfo->file($tmpPath);

    if ($ext === 'pdf') {
        $allowedPdfMimes = ['application/pdf', 'application/x-pdf'];
        if (!in_array($mime, $allowedPdfMimes, true)) {
            sendJson(['success' => false, 'error' => 'File content does not match a valid PDF document.'], 422);
        }
    } else {
        $allowedDocxMimes = [
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/zip',
            'application/octet-stream',
        ];
        if (!in_array($mime, $allowedDocxMimes, true)) {
            sendJson(['success' => false, 'error' => 'File content does not match a valid DOCX document.'], 422);
        }
    }

    $uploadsDir = dirname(__DIR__) . '/uploads';
    if (!is_dir($uploadsDir) && !mkdir($uploadsDir, 0750, true)) {
        sendJson(['success' => false, 'error' => 'Server upload directory is unavailable.'], 500);
    }

    $storedFilename = sprintf('u%d_%s.%s', $userId, bin2hex(random_bytes(16)), $ext);
    $destination = $uploadsDir . '/' . $storedFilename;

    if (!move_uploaded_file($tmpPath, $destination)) {
        sendJson(['success' => false, 'error' => 'Failed to store uploaded file.'], 500);
    }

    try {
        $extractedText = $ext === 'pdf'
            ? extractTextFromPdf($destination)
            : extractTextFromDocx($destination);

        if (!isReadableResumeText($extractedText)) {
            throw new RuntimeException('Extracted text is too short or unreadable to analyze reliably.');
        }

        // Bound stored text safely (up to 60,000 chars)
        $extractedText = cleanText($extractedText, 60000);
    } catch (Throwable $extractError) {
        @unlink($destination);
        sendJson([
            'success' => false,
            'error' => $extractError->getMessage(),
        ], 422);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO uploaded_resumes (user_id, original_filename, stored_filename, extracted_text)
         VALUES (:user_id, :original_filename, :stored_filename, :extracted_text)'
    );
    $stmt->execute([
        ':user_id' => $userId,
        ':original_filename' => cleanText($originalName, 255),
        ':stored_filename' => $storedFilename,
        ':extracted_text' => $extractedText,
    ]);

    $uploadId = (int) $pdo->lastInsertId();

    sendJson([
        'success' => true,
        'message' => 'Resume uploaded and text extracted successfully.',
        'upload' => [
            'upload_id' => $uploadId,
            'original_filename' => $originalName,
            'char_count' => strlen($extractedText),
            'extracted_preview' => cleanText($extractedText, 600),
            'extracted_text' => $extractedText,
        ],
    ], 201);
} catch (PDOException $e) {
    error_log('Upload resume DB error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to save uploaded resume record.'], 500);
}


<?php

header("Content-Type: application/json; charset=utf-8");

require_once dirname(__DIR__, 3) . "/config/db.php";
session_start();

if (!isset($_SESSION["requester_id"])) {
    http_response_code(401);
    echo json_encode(["message" => "Please log in first."]);
    exit;
}

$method = $_SERVER["REQUEST_METHOD"];

if ($method !== "GET" && $method !== "POST") {
    http_response_code(405);
    echo json_encode(["message" => "Method not allowed."]);
    exit;
}

if ($method === "GET") {
    $requestId = $_GET["requestId"] ?? "";
} else {
    $requestId = $_POST["requestId"] ?? "";
}

if (!ctype_digit((string)$requestId) || (int)$requestId <= 0) {
    http_response_code(400);
    echo json_encode(["message" => "Invalid request ID."]);
    exit;
}

$requestId = (int)$requestId;
$requesterId = (int)$_SESSION["requester_id"];

try {
    $check = $pdo->prepare(
        "SELECT status FROM sarf
         WHERE id = ? AND requester_id = ?"
    );

    $check->execute([$requestId, $requesterId]);
    $request = $check->fetch(PDO::FETCH_ASSOC);

    if (!$request) {
        http_response_code(404);
        echo json_encode(["message" => "Request not found."]);
        exit;
    }

    if ($method === "GET") {
        $statement = $pdo->prepare(
            "SELECT id, original_name, review_status, uploaded_at
             FROM sarf_signed_uploads
             WHERE sarf_id = ?
             ORDER BY id DESC"
        );

        $statement->execute([$requestId]);

        echo json_encode([
            "uploads" => $statement->fetchAll(PDO::FETCH_ASSOC)
        ]);
        exit;
    }

    if ($request["status"] !== "pending") {
        http_response_code(409);
        echo json_encode([
            "message" => "Only pending requests can upload documents."
        ]);
        exit;
    }

    $uploadedFiles = $_FILES["signedSarfFiles"] ?? null;

    if (!$uploadedFiles || !is_array($uploadedFiles["name"] ?? null)) {
        http_response_code(400);
        echo json_encode([
            "message" => "No files received. Check your PHP upload limits."
        ]);
        exit;
    }

    $count = count($uploadedFiles["name"]);

    if ($count < 1 || $count > 5) {
        http_response_code(400);
        echo json_encode([
            "message" => "Select between 1 and 5 files."
        ]);
        exit;
    }

    $allowedTypes = [
        "application/pdf" => "pdf",
        "image/jpeg" => "jpg",
        "image/png" => "png"
    ];

    $maxSize = 10 * 1024 * 1024;
    $fileInfo = new finfo(FILEINFO_MIME_TYPE);
    $validFiles = [];

    // Validate every file before saving anything.
    for ($i = 0; $i < $count; $i++) {
        $errorCode = $uploadedFiles["error"][$i];

        if ($errorCode !== UPLOAD_ERR_OK) {
            http_response_code(400);
            echo json_encode([
                "message" => "One of the files could not be uploaded."
            ]);
            exit;
        }

        $size = (int)$uploadedFiles["size"][$i];
        $temporaryPath = $uploadedFiles["tmp_name"][$i];

        if (
            $size <= 0 ||
            $size > $maxSize ||
            !is_uploaded_file($temporaryPath)
        ) {
            http_response_code(400);
            echo json_encode([
                "message" => "Each file must be 10 MB or smaller."
            ]);
            exit;
        }

        $mimeType = $fileInfo->file($temporaryPath);

        if (!isset($allowedTypes[$mimeType])) {
            http_response_code(400);
            echo json_encode([
                "message" => "Only PDF, JPG and PNG files are allowed."
            ]);
            exit;
        }

        $originalName = basename(
            str_replace("\\", "/", $uploadedFiles["name"][$i])
        );

        $validFiles[] = [
            "temporaryPath" => $temporaryPath,
            "originalName" => substr($originalName, 0, 255),
            "mimeType" => $mimeType,
            "size" => $size,
            "extension" => $allowedTypes[$mimeType]
        ];
    }

    $uploadDirectory = ("/Applications/XAMPP/xamppfiles/sarf-uploads");
    error_log("Folder exists: " . (is_dir($uploadDirectory) ? "YES" : "NO"));
error_log("Folder writable: " . (is_writable($uploadDirectory) ? "YES" : "NO"));

    if (
        !$uploadDirectory ||
        !is_dir($uploadDirectory) ||
        !is_writable($uploadDirectory)
    ) {
        http_response_code(500);
        echo json_encode([
            "message" => "Document storage is not configured."
        ]);
        exit;
    }

    $movedPaths = [];
    $savedUploads = [];

    try {
        $pdo->beginTransaction();

        $lock = $pdo->prepare(
            "SELECT status FROM sarf
             WHERE id = ? AND requester_id = ?
             FOR UPDATE"
        );

        $lock->execute([$requestId, $requesterId]);
        $currentRequest = $lock->fetch(PDO::FETCH_ASSOC);

        if (!$currentRequest || $currentRequest["status"] !== "pending") {
            throw new DomainException(
                "This request can no longer receive uploads."
            );
        }

        $save = $pdo->prepare(
            "INSERT INTO sarf_signed_uploads (
                sarf_id,
                original_name,
                stored_name,
                mime_type,
                file_size
            ) VALUES (?, ?, ?, ?, ?)"
        );

        foreach ($validFiles as $file) {
            $storedName = bin2hex(random_bytes(16))
                . "." . $file["extension"];

            $destination = rtrim(
                $uploadDirectory,
                DIRECTORY_SEPARATOR
            ) . DIRECTORY_SEPARATOR . $storedName;

            if (!move_uploaded_file(
                $file["temporaryPath"],
                $destination
            )) {
                throw new RuntimeException("Could not save file.");
            }

            $movedPaths[] = $destination;

            $save->execute([
                $requestId,
                $file["originalName"],
                $storedName,
                $file["mimeType"],
                $file["size"]
            ]);

            $savedUploads[] = [
                "id" => (int)$pdo->lastInsertId(),
                "original_name" => $file["originalName"],
                "review_status" => "pending_review"
            ];
        }

        $pdo->commit();

        http_response_code(201);
        echo json_encode([
            "message" => "Files uploaded successfully.",
            "uploads" => array_reverse($savedUploads)
        ]);

    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }

        foreach ($movedPaths as $path) {
            if (is_file($path)) {
                unlink($path);
            }
        }

        error_log($error->getMessage());

        if ($error instanceof DomainException) {
            http_response_code(409);
            echo json_encode(["message" => $error->getMessage()]);
        } else {
            http_response_code(500);
            echo json_encode([
                "message" => "Could not upload the documents."
            ]);
        }
    }

} catch (Throwable $error) {
    error_log($error->getMessage());

    http_response_code(500);
    echo json_encode([
        "message" => "An unexpected error occurred."
    ]);
}

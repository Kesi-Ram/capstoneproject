<?php

// Read Supabase credentials
$host = getenv("SUPABASE_DB_HOST");
$port = 5432;
$database = "postgres";
$username = getenv("SUPABASE_DB_USER");
$password = getenv("SUPABASE_DB_PASSWORD");

// Find the SSL certificate relative to this PHP file
$certificate = str_replace(
    "\\",
    "/",
    dirname(__DIR__, 2) . "/prod-ca-2021.crt"
);

// Check required database credentials
if (!$host || !$username || !$password) {
    http_response_code(500);
    exit("Database configuration is missing.");
}

// Check whether the SSL certificate exists and is readable
if (!is_readable($certificate)) {
    error_log("Supabase SSL certificate not found: " . $certificate);

    http_response_code(500);
    exit("Database SSL certificate is missing.");
}

try {
    $pdo = new PDO(
        "pgsql:host=$host;port=$port;dbname=$database;" .
        "sslmode=verify-full;sslrootcert=$certificate",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
        ]
    );

} catch (PDOException $error) {
    error_log($error->getMessage());

    http_response_code(500);
    header("Content-Type: application/json");

    echo json_encode([
        "message" => "Database connection failed."
    ]);

    exit;
}
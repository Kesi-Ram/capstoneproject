
<?php

$host = getenv("SUPABASE_DB_HOST");
$port = 5432;
$database = "postgres";
$username = getenv("SUPABASE_DB_USER");
$password = getenv("SUPABASE_DB_PASSWORD");
$certificate = getenv("SUPABASE_DB_CA_CERT");

if (!$host || !$username || !$password || !$certificate) {
    http_response_code(500);
    exit("Database configuration is missing.");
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

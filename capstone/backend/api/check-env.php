<?php
header("Content-Type: application/json");

$variables = [
    "SUPABASE_DB_HOST",
    "SUPABASE_DB_USER",
    "SUPABASE_DB_PASSWORD",
    "SUPABASE_DB_CA_CERT"
];

foreach ($variables as $name) {
    $value = getenv($name);
    echo $name . ": " . ($value !== false && $value !== "" ? "FOUND" : "MISSING") . "\n";
}
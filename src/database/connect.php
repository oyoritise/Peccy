<?php
$config = require __DIR__ . '/config.php';

$conn = mysqli_connect($config['host'], $config['user'], $config['pass'], $config['name']);

if (!$conn) {
    die("Connection failed: " . mysqli_connect_error());
}

echo "Connected successfully";
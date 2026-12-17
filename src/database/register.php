<?php
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Use the sign-up form.');
}

$username = $_POST['username'] ?? '';
$email = $_POST['email'] ?? '';
$password = $_POST['password'] ?? '';
$confirmPassword = $_POST['confirm-password'] ?? '';

if (
    !is_string($username) ||
    !is_string($email) ||
    !is_string($password) ||
    !is_string($confirmPassword)
) {
    http_response_code(400);
    exit('Please provide valid sign-up details.');
}

$username = trim($username);
$email = trim($email);

if (
    $username === '' ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) ||
    strlen($password) < 8 ||
    $password !== $confirmPassword
) {
    http_response_code(400);
    exit('Check your username, email, and password fields.');
}

require __DIR__ . '/connect.php';

$hash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $conn->prepare(
    'INSERT INTO users (username, Email, Password_Hash) VALUES (?, ?, ?)'
);
if (!$stmt) {
    error_log('Could not prepare registration query: ' . $conn->error);
    http_response_code(500);
    exit('Could not create the account.');
}

$stmt->bind_param('sss', $username, $email, $hash);

if (!$stmt->execute()) {
    error_log('Registration insert failed: ' . $stmt->error);
    http_response_code(500);
    exit('Could not create the account.');
}

header('Location: ../frontend/templates/signIn.html');
exit;
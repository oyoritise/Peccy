<?php
session_start();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Use the sign-in form.');
}

$email = $_POST['email'] ?? '';
$password = $_POST['password'] ?? '';

if (
    !is_string($email) ||
    !filter_var(trim($email), FILTER_VALIDATE_EMAIL) ||
    !is_string($password) ||
    $password === ''
) {
    http_response_code(400);
    exit('Enter a valid email and password.');
}

require __DIR__ . '/connect.php';

$stmt = $conn->prepare(
    'SELECT user_id, username, Password_Hash FROM users WHERE Email = ? LIMIT 1'
);

if (!$stmt) {
    error_log('Could not prepare login query: ' . $conn->error);
    http_response_code(500);
    exit('Sign-in is temporarily unavailable.');
}

$email = trim($email);
$stmt->bind_param('s', $email);
$stmt->execute();
$stmt->bind_result($userId, $username, $passwordHash);
$found = $stmt->fetch();
$stmt->close();

if (!$found || !password_verify($password, $passwordHash)) {
    http_response_code(401);
    exit('Email or password is incorrect.');
}

session_regenerate_id(true);
$_SESSION['user_id'] = $userId;
$_SESSION['username'] = $username;

header('Location: ../frontend/html/homepage.html');
exit;
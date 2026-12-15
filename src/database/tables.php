<?php
require __DIR__ . '/connect.php';

$tables = [];

$tables['users'] = "CREATE TABLE IF NOT EXISTS users (
    user_id INT(4) AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    Email VARCHAR(100) NOT NULL UNIQUE,
    Password_Hash VARCHAR(255) NOT NULL
);";

$tables['teams'] = "CREATE TABLE IF NOT EXISTS teams (
    team_id INT(4) AUTO_INCREMENT PRIMARY KEY,
    team_name VARCHAR(50) NOT NULL UNIQUE,
    team_stats VARCHAR(255) NOT NULL,
    team_description VARCHAR(255) NOT NULL
);";

$tables['players'] = "CREATE TABLE IF NOT EXISTS players (
    player_id INT(4) AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    team_id INT(4) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    Email VARCHAR(100) NOT NULL UNIQUE,
    FOREIGN KEY (team_id) REFERENCES teams(team_id)
);";

$tables['matches'] = "CREATE TABLE IF NOT EXISTS matches (
    match_id INT(4)  AUTO_INCREMENT PRIMARY KEY,
    status VARCHAR(50) NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'finished', 'cancelled')),
    scheduled_time DATETIME NOT NULL,
    scoreboard VARCHAR(255) NOT NULL,
    team1_id INT(4) NOT NULL,
    team2_id INT(4) NOT NULL,
    FOREIGN KEY (team1_id) REFERENCES teams(team_id),
    FOREIGN KEY (team2_id) REFERENCES teams(team_id)
);";

$tables['Alerts'] = "CREATE TABLE IF NOT EXISTS Alerts (
    alert_id INT(4) AUTO_INCREMENT PRIMARY KEY,
    match_id INT(4) NOT NULL,
    user_id INT(4) NOT NULL,
    alert_type VARCHAR(50) NOT NULL,
    message VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (match_id) REFERENCES matches(match_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);";

$tables['Products'] = "CREATE TABLE IF NOT EXISTS Products (
    product_id INT(4) AUTO_INCREMENT PRIMARY KEY,
    product_name VARCHAR(100) NOT NULL,
    product_description VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    stock_quantity INT(4) NOT NULL
);";

$tables['Favourites'] = "CREATE TABLE IF NOT EXISTS Favourites (
    favourite_id INT(4) AUTO_INCREMENT PRIMARY KEY,
    user_id INT(4) NOT NULL,
    product_id INT(4) NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (product_id) REFERENCES Products(product_id),
    FOREIGN KEY (player_id) REFERENCES players(player_id)
);";

foreach ($tables as $name => $sql) {
    if (mysqli_query($conn, $sql)) {
        echo "\nTable $name is ready";
    } else {
        echo "\nError creating $name: " . mysqli_error($conn);
    }
}
CREATE DATABASE IF NOT EXISTS Smartdoor;
USE Smartdoor;

-- Tạo bảng faces (lưu thông tin người dùng)
CREATE TABLE IF NOT EXISTS faces (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(50),
    note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tạo bảng history (lưu lịch sử ra vào)
CREATE TABLE IF NOT EXISTS history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    time DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tạo index để tăng tốc truy vấn
CREATE INDEX idx_name ON faces(name);
CREATE INDEX idx_time ON history(time);
CREATE INDEX idx_history_name ON history(name);

-- Hiển thị các bảng đã tạo
SHOW TABLES;

-- Hiển thị cấu trúc bảng
DESCRIBE faces;
DESCRIBE history;

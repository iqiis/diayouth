-- ============================================================
-- Database: dia_youth_db
-- Aplikasi : DIA-YOUTH (Diabetes Early Warning for Youth)
-- Peran    : Tamu (Guest, tanpa login) & Pengguna (User)
-- Kompatibel: MySQL 5.7+ / MySQL 8.0+ / MariaDB (XAMPP phpMyAdmin)
-- ============================================================

CREATE DATABASE IF NOT EXISTS `dia_youth_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `dia_youth_db`;

-- ------------------------------------------------------------
-- Tabel: users (menyimpan akun Pengguna / User terdaftar)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `default_age` TINYINT UNSIGNED NOT NULL DEFAULT 22,
  `default_gender` ENUM('Female', 'Male') NOT NULL DEFAULT 'Female',
  `default_weight_kg` DECIMAL(5,2) NOT NULL DEFAULT 62.00,
  `default_height_cm` DECIMAL(5,2) NOT NULL DEFAULT 167.00,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Tabel: screenings (riwayat skrining risiko milik User)
-- Catatan: Guest (tanpa login) menyimpan riwayat sementara di
--          localStorage browser, bukan di tabel ini.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `screenings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `age` TINYINT UNSIGNED NOT NULL,
  `gender` ENUM('Female', 'Male') NOT NULL,
  `weight_kg` DECIMAL(5,2) NOT NULL,
  `height_cm` DECIMAL(5,2) NOT NULL,
  `bmi` DECIMAL(4,1) NOT NULL,
  `bmi_category` VARCHAR(30) NOT NULL DEFAULT 'Normal',
  `hba1c_level` DECIMAL(4,2) NOT NULL,
  `blood_glucose_level` DECIMAL(6,2) NOT NULL,
  `hypertension` TINYINT(1) NOT NULL DEFAULT 0,
  `heart_disease` TINYINT(1) NOT NULL DEFAULT 0,
  `smoking_history` ENUM('never', 'former', 'current', 'No Info') NOT NULL DEFAULT 'never',
  `probability` DECIMAL(5,1) NOT NULL,
  `tier` ENUM('low', 'moderate', 'high') NOT NULL,
  `label` VARCHAR(30) NOT NULL,
  `model_source` VARCHAR(40) NOT NULL DEFAULT 'backend_model',
  `screened_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_screenings_user_date` (`user_id`, `screened_at`),
  CONSTRAINT `fk_screenings_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Data Contoh (Demo User)
-- Email    : nadia@diayouth.id
-- Password : diayouth123
-- ------------------------------------------------------------
INSERT INTO `users` (`name`, `email`, `password_hash`, `default_age`, `default_gender`, `default_weight_kg`, `default_height_cm`)
VALUES ('Nadia Putri', 'nadia@diayouth.id', 'pbkdf2_sha256$100000$a1b2c3d4e5f60718293a4b5c6d7e8f90$VjudRJV9yxbTKvtDcyj10QbP6JEZdH7BRMU4kpKH5xE=', 22, 'Female', 62.00, 167.00)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

SET @demo_user_id = (SELECT `id` FROM `users` WHERE `email` = 'nadia@diayouth.id' LIMIT 1);

INSERT INTO `screenings`
  (`user_id`, `age`, `gender`, `weight_kg`, `height_cm`, `bmi`, `bmi_category`, `hba1c_level`, `blood_glucose_level`, `hypertension`, `heart_disease`, `smoking_history`, `probability`, `tier`, `label`, `model_source`, `screened_at`)
VALUES
  (@demo_user_id, 21, 'Female', 62.50, 167.00, 22.4, 'Normal', 5.20, 102.00, 0, 0, 'never', 24.9, 'low', 'Risiko Rendah', 'backend_model', '2026-01-12 09:30:00'),
  (@demo_user_id, 22, 'Female', 64.50, 167.00, 23.1, 'Normal', 5.60, 124.00, 0, 0, 'never', 35.1, 'moderate', 'Risiko Sedang', 'backend_model', '2026-04-03 14:15:00'),
  (@demo_user_id, 22, 'Female', 64.00, 167.00, 22.8, 'Normal', 5.50, 118.00, 0, 0, 'never', 32.6, 'moderate', 'Risiko Sedang', 'backend_model', '2026-08-14 10:45:00'),
  (@demo_user_id, 22, 'Female', 62.00, 167.00, 22.2, 'Normal', 5.30, 108.00, 0, 0, 'never', 28.4, 'low', 'Risiko Rendah', 'backend_model', '2026-12-17 08:20:00');

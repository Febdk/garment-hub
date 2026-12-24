-- Migration 001: baseline schema Garment Hub / Mon-FG.
-- Aman untuk database baru maupun database lama karena seluruh tabel memakai IF NOT EXISTS.
-- Kolom legacy yang belum ada akan dilengkapi oleh migration 002.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `password` varchar(100) NOT NULL,
  `role` enum('admin','helper') NOT NULL DEFAULT 'helper',
  `full_name` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `buyers` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `buyer_name` varchar(100) NOT NULL,
  `logo_url` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `name` varchar(255) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `buyer_name` (`buyer_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `purchase_orders` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `buyer` varchar(100) NOT NULL,
  `po_number` varchar(100) NOT NULL,
  `style_code` varchar(100) NOT NULL,
  `color_code` varchar(100) DEFAULT NULL,
  `total_qty` int(11) NOT NULL DEFAULT 0,
  `ex_fty_date` date NOT NULL,
  `status` varchar(50) NOT NULL DEFAULT 'Pending',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `inspection_internal_by` varchar(100) DEFAULT NULL,
  `inspection_internal_at` datetime DEFAULT NULL,
  `inspection_external_by` varchar(100) DEFAULT NULL,
  `inspection_external_at` datetime DEFAULT NULL,
  `revised_ex_fty_date` date DEFAULT NULL,
  `shipment_note` text DEFAULT NULL,
  `buyer_logo` varchar(255) DEFAULT NULL,
  `qty_in` int(11) NOT NULL DEFAULT 0,
  `qty_out` int(11) NOT NULL DEFAULT 0,
  `shipped_at` datetime DEFAULT NULL,
  `shipped_by` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_po_number` (`po_number`),
  KEY `idx_buyer` (`buyer`),
  KEY `idx_status` (`status`),
  KEY `idx_ex_fty` (`ex_fty_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `po_colors` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `po_id` int(11) NOT NULL,
  `color_code` varchar(50) NOT NULL,
  `total_qty` int(11) NOT NULL DEFAULT 0,
  `carton_qty` int(11) NOT NULL DEFAULT 0,
  `rack_location` varchar(50) NOT NULL DEFAULT '',
  `helper_name` varchar(100) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_po_id` (`po_id`),
  CONSTRAINT `po_colors_ibfk_1` FOREIGN KEY (`po_id`) REFERENCES `purchase_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `carton_movements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `po_id` int(11) NOT NULL,
  `type` enum('IN','OUT') NOT NULL,
  `quantity` int(11) NOT NULL,
  `reason` varchar(100) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `recorded_by` int(11) DEFAULT NULL,
  `recorded_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `color_id` int(11) DEFAULT NULL,
  `voided_at` datetime DEFAULT NULL,
  `voided_by` varchar(100) DEFAULT NULL,
  `void_reason` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_po_id` (`po_id`),
  KEY `idx_recorded_by` (`recorded_by`),
  KEY `idx_color_id` (`color_id`),
  CONSTRAINT `carton_movements_ibfk_1` FOREIGN KEY (`po_id`) REFERENCES `purchase_orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `carton_movements_ibfk_2` FOREIGN KEY (`recorded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `qty_verification_requests` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `po_id` int(11) NOT NULL,
  `color_id` int(11) DEFAULT NULL,
  `color_code` varchar(50) DEFAULT NULL,
  `status` enum('pending_admin','updated_by_admin','acknowledged') NOT NULL DEFAULT 'pending_admin',
  `requested_by` varchar(100) NOT NULL,
  `request_note` text DEFAULT NULL,
  `physical_qty_snapshot` int(11) NOT NULL DEFAULT 0,
  `target_qty_before` int(11) NOT NULL DEFAULT 0,
  `target_qty_after` int(11) DEFAULT NULL,
  `resolved_by` varchar(100) DEFAULT NULL,
  `resolution_note` text DEFAULT NULL,
  `acknowledged_by` varchar(100) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `resolved_at` datetime DEFAULT NULL,
  `acknowledged_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_qvr_po_id` (`po_id`),
  KEY `idx_qvr_status` (`status`),
  CONSTRAINT `qvr_po_ibfk_1` FOREIGN KEY (`po_id`) REFERENCES `purchase_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(100) NOT NULL DEFAULT 'System',
  `action` varchar(100) NOT NULL,
  `details` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
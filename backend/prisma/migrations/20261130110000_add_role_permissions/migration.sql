CREATE TABLE `role_permissions` (
    `role` ENUM('ADMIN', 'PETUGAS', 'ANGGOTA') NOT NULL,
    `permission` VARCHAR(191) NOT NULL,
    `allowed` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`role`, `permission`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `role_permissions` (`role`, `permission`, `allowed`)
SELECT r.role, p.permission,
       CASE r.role
         WHEN 'ADMIN' THEN p.admin_allowed
         WHEN 'PETUGAS' THEN p.staff_allowed
         ELSE p.member_allowed
       END AS allowed
FROM (
  SELECT 'ADMIN' AS role UNION ALL SELECT 'PETUGAS' UNION ALL SELECT 'ANGGOTA'
) r
CROSS JOIN (
  SELECT 'dashboard.view' AS permission, 1 AS admin_allowed, 1 AS staff_allowed, 1 AS member_allowed
  UNION ALL SELECT 'catalog.view', 1, 1, 1
  UNION ALL SELECT 'profile.manage', 1, 1, 1
  UNION ALL SELECT 'books.manage', 1, 1, 0
  UNION ALL SELECT 'trash.manage', 1, 1, 0
  UNION ALL SELECT 'members.manage', 1, 1, 0
  UNION ALL SELECT 'loans.manage', 1, 1, 0
  UNION ALL SELECT 'returns.manage', 1, 1, 0
  UNION ALL SELECT 'reservations.manage', 1, 1, 0
  UNION ALL SELECT 'fines.manage', 1, 1, 0
  UNION ALL SELECT 'fines.waive', 1, 0, 0
  UNION ALL SELECT 'reports.view', 1, 1, 0
  UNION ALL SELECT 'settings.view', 1, 1, 0
  UNION ALL SELECT 'settings.manage', 1, 0, 0
  UNION ALL SELECT 'staff.manage', 1, 0, 0
  UNION ALL SELECT 'audit.view', 1, 0, 0
  UNION ALL SELECT 'access.manage', 1, 0, 0
  UNION ALL SELECT 'member.loans', 0, 0, 1
  UNION ALL SELECT 'member.reservations', 0, 0, 1
  UNION ALL SELECT 'member.fines', 0, 0, 1
) p;

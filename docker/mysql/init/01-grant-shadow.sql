-- Prisma `migrate dev` membuat database bayangan sementara dengan prefix ini.
-- Grant dibatasi ke pola nama tersebut, bukan seluruh server.
GRANT ALL PRIVILEGES ON `prisma_migrate_shadow_db_%`.* TO 'perpustakaan'@'%';
FLUSH PRIVILEGES;

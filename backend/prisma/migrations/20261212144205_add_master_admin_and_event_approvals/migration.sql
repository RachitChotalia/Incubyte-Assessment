-- CreateEnum
CREATE TYPE "AdminStatus" AS ENUM ('APPROVED', 'PENDING', 'REJECTED');

-- CreateEnum
CREATE TYPE "EventApprovalStatus" AS ENUM ('APPROVED', 'PENDING', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserRole" ADD VALUE 'ORGANISER';
ALTER TYPE "UserRole" ADD VALUE 'MASTER_ADMIN';

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "approval_status" "EventApprovalStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "organiser_id" UUID;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "admin_status" "AdminStatus" NOT NULL DEFAULT 'APPROVED';

-- CreateIndex
CREATE INDEX "events_deleted_at_approval_status_date_time_idx" ON "events"("deleted_at", "approval_status", "date_time");

-- CreateIndex
CREATE INDEX "events_organiser_id_deleted_at_idx" ON "events"("organiser_id", "deleted_at");

-- CreateIndex
CREATE INDEX "users_role_admin_status_idx" ON "users"("role", "admin_status");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

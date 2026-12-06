-- AlterTable
ALTER TABLE "customers" ADD COLUMN "mtn_verification_status" TEXT,
ADD COLUMN "mtn_verified_at" TIMESTAMP(3);

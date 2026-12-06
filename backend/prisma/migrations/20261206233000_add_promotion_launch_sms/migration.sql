-- AlterTable
ALTER TABLE "promotions" ADD COLUMN "send_launch_sms" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "launch_sms_sent_at" TIMESTAMP(3),
ADD COLUMN "launch_sms_sent_count" INTEGER;

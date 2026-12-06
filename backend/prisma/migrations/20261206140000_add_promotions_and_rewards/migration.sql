-- CreateEnum
CREATE TYPE "PromotionType" AS ENUM ('PRICE_OVERRIDE', 'RAFFLE_DRAW', 'MILESTONE_REWARD', 'LEADERBOARD_REWARD');

-- CreateEnum
CREATE TYPE "PromotionRewardType" AS ENUM ('DATA_BUNDLE', 'WALLET_CREDIT');

-- CreateEnum
CREATE TYPE "PromotionRewardStatus" AS ENUM ('PENDING', 'PROCESSING', 'FULFILLED', 'FAILED', 'CANCELLED');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN "promotion_id" TEXT,
ADD COLUMN "original_price" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "promotions" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "badge_text" TEXT,
    "type" "PromotionType" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "apply_to_ussd" BOOLEAN NOT NULL DEFAULT true,
    "target_audience" TEXT NOT NULL DEFAULT 'customer',
    "qualifying_network" "Network",
    "min_volume_mb" INTEGER,
    "min_spend_ghs" DECIMAL(10,2),
    "min_orders_count" INTEGER,
    "allow_multiple_entries" BOOLEAN NOT NULL DEFAULT false,
    "max_winners" INTEGER,
    "reward_type" "PromotionRewardType",
    "reward_bundle_id" TEXT,
    "reward_amount_ghs" DECIMAL(10,2),
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_bundle_prices" (
    "id" TEXT NOT NULL,
    "promotion_id" TEXT NOT NULL,
    "bundle_id" TEXT NOT NULL,
    "promo_price" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promotion_bundle_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_rewards" (
    "id" TEXT NOT NULL,
    "promotion_id" TEXT NOT NULL,
    "recipient_phone" TEXT,
    "recipient_name" TEXT,
    "user_id" TEXT,
    "qualifying_value" TEXT,
    "reward_type" "PromotionRewardType" NOT NULL,
    "reward_bundle_id" TEXT,
    "reward_amount_ghs" DECIMAL(10,2),
    "status" "PromotionRewardStatus" NOT NULL DEFAULT 'PENDING',
    "provider_ref" TEXT,
    "provider_response" TEXT,
    "notified_at" TIMESTAMP(3),
    "fulfilled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotion_rewards_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "orders_promotion_id_idx" ON "orders"("promotion_id");

-- CreateIndex
CREATE INDEX "promotions_type_is_active_starts_at_ends_at_idx" ON "promotions"("type", "is_active", "starts_at", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_bundle_prices_promotion_id_bundle_id_key" ON "promotion_bundle_prices"("promotion_id", "bundle_id");

-- CreateIndex
CREATE UNIQUE INDEX "promotion_rewards_provider_ref_key" ON "promotion_rewards"("provider_ref");

-- CreateIndex
CREATE INDEX "promotion_rewards_promotion_id_status_idx" ON "promotion_rewards"("promotion_id", "status");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_reward_bundle_id_fkey" FOREIGN KEY ("reward_bundle_id") REFERENCES "data_bundles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_bundle_prices" ADD CONSTRAINT "promotion_bundle_prices_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_bundle_prices" ADD CONSTRAINT "promotion_bundle_prices_bundle_id_fkey" FOREIGN KEY ("bundle_id") REFERENCES "data_bundles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_rewards" ADD CONSTRAINT "promotion_rewards_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_rewards" ADD CONSTRAINT "promotion_rewards_reward_bundle_id_fkey" FOREIGN KEY ("reward_bundle_id") REFERENCES "data_bundles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_rewards" ADD CONSTRAINT "promotion_rewards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

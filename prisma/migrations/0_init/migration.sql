-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopSettings" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "ratePerSqIn" DOUBLE PRECISION NOT NULL DEFAULT 0.02,
    "qtyTiersEnabled" BOOLEAN NOT NULL DEFAULT false,
    "qtyTiers" JSONB NOT NULL DEFAULT '[{"min":1,"max":14,"discount":0},{"min":15,"max":49,"discount":0.20},{"min":50,"max":99,"discount":0.30},{"min":100,"max":249,"discount":0.40},{"min":250,"max":null,"discount":0.50}]',
    "sheetWidthIn" DOUBLE PRECISION NOT NULL DEFAULT 22,
    "maxHeightIn" DOUBLE PRECISION NOT NULL DEFAULT 60,
    "dpi" INTEGER NOT NULL DEFAULT 300,
    "gapIn" DOUBLE PRECISION NOT NULL DEFAULT 0.2,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UploadedFile" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "r2Key" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "widthPx" INTEGER NOT NULL,
    "heightPx" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UploadedFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopSettings_shop_key" ON "ShopSettings"("shop");

-- CreateIndex
CREATE UNIQUE INDEX "UploadedFile_token_key" ON "UploadedFile"("token");


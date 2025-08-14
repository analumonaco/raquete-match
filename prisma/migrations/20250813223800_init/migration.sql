-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "rm";

-- CreateEnum
CREATE TYPE "rm"."rack_format" AS ENUM ('redondo', 'gota', 'diamante');

-- CreateEnum
CREATE TYPE "rm"."balance_t" AS ENUM ('cabo', 'central', 'cabeca');

-- CreateEnum
CREATE TYPE "rm"."eva_tipo_t" AS ENUM ('soft', 'medio', 'hard');

-- CreateEnum
CREATE TYPE "rm"."textura_t" AS ENUM ('lisa', 'media', 'agressiva');

-- CreateEnum
CREATE TYPE "rm"."sweet_spot_t" AS ENUM ('pequeno', 'medio', 'grande');

-- CreateEnum
CREATE TYPE "rm"."face_material_t" AS ENUM ('vidro', '3K', '12K', '18K', 'hibrido');

-- CreateEnum
CREATE TYPE "rm"."status_consulta_t" AS ENUM ('created', 'paid', 'answers_submitted', 'confirmed', 'completed');

-- CreateTable
CREATE TABLE "rm"."users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rm"."rackets" (
    "id" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "peso_g_min" INTEGER,
    "peso_g_max" INTEGER,
    "espessura_mm" INTEGER NOT NULL,
    "formato" "rm"."rack_format",
    "balance" "rm"."balance_t",
    "rigidez" INTEGER,
    "frame_material" TEXT,
    "face" "rm"."face_material_t",
    "eva" "rm"."eva_tipo_t",
    "furacao" JSONB,
    "sweet_spot" "rm"."sweet_spot_t",
    "textura" "rm"."textura_t",
    "tecnologias" JSONB,
    "assinada_por" TEXT,
    "usada_por" TEXT,
    "preco_centavos" BIGINT,
    "link_oficial" TEXT,
    "popularidade_base" DECIMAL(65,30),
    "pop_signals" JSONB,
    "pop_total" DECIMAL(65,30),
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rackets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rm"."consultations" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "status" "rm"."status_consulta_t" NOT NULL DEFAULT 'created',
    "device_fingerprint" TEXT,
    "paid_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "render_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consultations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rm"."answers" (
    "consultation_id" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "locked_at" TIMESTAMP(3),
    "mini_quiz_passed" BOOLEAN NOT NULL DEFAULT false,
    "revision_used" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "answers_pkey" PRIMARY KEY ("consultation_id")
);

-- CreateTable
CREATE TABLE "rm"."recommendations" (
    "consultation_id" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "score_params" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recommendations_pkey" PRIMARY KEY ("consultation_id")
);

-- CreateTable
CREATE TABLE "rm"."attempt_logs" (
    "id" BIGSERIAL NOT NULL,
    "consultation_id" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "diff_json" JSONB,
    "allowed" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempt_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rm"."weights" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "params" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "weights_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "rm"."users"("email");

-- CreateIndex
CREATE INDEX "rackets_espessura_mm_idx" ON "rm"."rackets"("espessura_mm");

-- CreateIndex
CREATE UNIQUE INDEX "rackets_marca_modelo_key" ON "rm"."rackets"("marca", "modelo");

-- CreateIndex
CREATE INDEX "consultations_user_id_created_at_idx" ON "rm"."consultations"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "attempt_logs_consultation_id_created_at_idx" ON "rm"."attempt_logs"("consultation_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "weights_name_key" ON "rm"."weights"("name");

-- AddForeignKey
ALTER TABLE "rm"."consultations" ADD CONSTRAINT "consultations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "rm"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rm"."answers" ADD CONSTRAINT "answers_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "rm"."consultations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rm"."recommendations" ADD CONSTRAINT "recommendations_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "rm"."consultations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rm"."attempt_logs" ADD CONSTRAINT "attempt_logs_consultation_id_fkey" FOREIGN KEY ("consultation_id") REFERENCES "rm"."consultations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

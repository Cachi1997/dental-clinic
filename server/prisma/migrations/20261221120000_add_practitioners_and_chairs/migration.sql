-- CreateTable
CREATE TABLE "practitioners" (
    "id" SERIAL NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "document_type" "document_type" NOT NULL,
    "document_number" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "practitioners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chairs" (
    "id" SERIAL NOT NULL,
    "number" INTEGER NOT NULL,
    "location" TEXT,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "chairs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "practitioners_document_type_document_number_key" ON "practitioners"("document_type", "document_number");

-- CreateIndex
CREATE UNIQUE INDEX "chairs_number_key" ON "chairs"("number");


-- AddCheckConstraint: chairs are numbered from 1
ALTER TABLE "chairs" ADD CONSTRAINT "chairs_number_positive_check" CHECK ("number" > 0);

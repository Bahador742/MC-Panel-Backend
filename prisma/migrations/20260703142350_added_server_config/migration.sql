-- CreateTable
CREATE TABLE "ServerConfig" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "serverIp" TEXT NOT NULL,
    "startScript" TEXT NOT NULL,

    CONSTRAINT "ServerConfig_pkey" PRIMARY KEY ("id")
);

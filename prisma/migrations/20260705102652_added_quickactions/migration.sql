-- CreateTable
CREATE TABLE "QuickAction" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "command" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "QuickAction_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "QuickAction" ADD CONSTRAINT "QuickAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

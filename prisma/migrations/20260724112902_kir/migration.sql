-- DropForeignKey
ALTER TABLE "QuickAction" DROP CONSTRAINT "QuickAction_userId_fkey";

-- AddForeignKey
ALTER TABLE "QuickAction" ADD CONSTRAINT "QuickAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

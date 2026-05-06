/*
  Warnings:

  - You are about to drop the column `comment` on the `Trade` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Trade" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ticker" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SEK',
    "entryPrice" REAL NOT NULL,
    "stopLoss" REAL NOT NULL,
    "targetPrice" REAL NOT NULL,
    "quantity" INTEGER NOT NULL,
    "buyCommission" REAL NOT NULL DEFAULT 0,
    "exitPrice" REAL,
    "sellCommission" REAL,
    "exitDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resultSek" REAL
);
INSERT INTO "new_Trade" ("date", "entryPrice", "id", "quantity", "resultSek", "status", "stopLoss", "targetPrice", "ticker") SELECT "date", "entryPrice", "id", "quantity", "resultSek", "status", "stopLoss", "targetPrice", "ticker" FROM "Trade";
DROP TABLE "Trade";
ALTER TABLE "new_Trade" RENAME TO "Trade";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

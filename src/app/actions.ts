"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function saveTrade(data: any) {
  try {
    await prisma.trade.create({
      data: {
        ticker: data.ticker,
        currency: data.currency,
        entryPrice: Number(data.entryPrice),
        stopLoss: Number(data.stopLoss),
        targetPrice: Number(data.targetPrice),
        quantity: Number(data.quantity),
        buyCommission: Number(data.buyCommission) || 0,
        status: "OPEN",
      },
    });
    revalidatePath("/");
  } catch (error) {
    console.error("Fel vid sparande:", error);
  }
}

export async function sellTrade(
  id: number,
  exitPrice: number,
  sellCommission: number,
) {
  try {
    await prisma.trade.update({
      where: { id },
      data: {
        exitPrice: Number(exitPrice),
        sellCommission: Number(sellCommission) || 0,
        exitDate: new Date(),
        status: "CLOSED",
      },
    });
    revalidatePath("/");
  } catch (error) {
    console.error("Fel vid försäljning:", error);
  }
}

export async function getTrades() {
  try {
    return await prisma.trade.findMany({
      orderBy: { date: "desc" },
    });
  } catch (error) {
    console.error("Fetch error:", error);
    return [];
  }
}

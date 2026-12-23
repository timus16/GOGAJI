import assert from "node:assert/strict";
import test from "node:test";
import { isKnownSku, wallpaperPriceForSku, formatWallpaperPrice } from "~/server/price-table.server";
import { DISPLAY_PRICES } from "~/lib/pricing";
import { findPaidMasterEngineEntitlement, insertWallpaper, resetMemoryStore, settleWallpaperPayment } from "~/server/db";

test("master_engine SKU is ₹999 (99900 paise) and entitlement is isolated", async () => {
  assert.equal(isKnownSku("master_engine"), true);
  assert.deepEqual(wallpaperPriceForSku("master_engine"), { amount: 99900, currency: "INR" });
  assert.equal(formatWallpaperPrice("master_engine"), "₹999");
  assert.equal(DISPLAY_PRICES.master_engine, "₹999");

  resetMemoryStore();

  await insertWallpaper({
    id: "ord-master-1",
    userId: "user-alpha",
    ipHash: "test",
    wallpaperPrompt: "master engine",
    sku: "master_engine",
    status: "pending_payment",
  });
  await settleWallpaperPayment({
    providerRef: "upi_master_1",
    wallpaperId: "ord-master-1",
    userId: "user-alpha",
    sku: "master_engine",
    status: "paid",
  });

  const alphaEnt = await findPaidMasterEngineEntitlement("user-alpha");
  const betaEnt = await findPaidMasterEngineEntitlement("user-beta");

  assert.equal(alphaEnt.ok && alphaEnt.value?.sku, "master_engine");
  assert.equal(betaEnt.ok && betaEnt.value, null);
});

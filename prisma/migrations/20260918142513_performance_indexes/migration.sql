-- CreateIndex
CREATE INDEX "Product_tenantId_deletedAt_createdAt_idx" ON "Product"("tenantId", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "Sale_tenantId_soldAt_status_idx" ON "Sale"("tenantId", "soldAt", "status");

-- CreateIndex
CREATE INDEX "StockMovement_productId_occurredAt_idx" ON "StockMovement"("productId", "occurredAt");

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";

import { getProducts } from "@/lib/products/product-query";

export async function getProductsServer({
  search = "",
  categoryId = null,
  page = 1,
  limit = 20,
} = {}) {
  const token = await getSessionCookie();

  const session = await resolveSession(token);

  const context = await authorize({
    authenticatedUserId: session.user.id,
    activeTenantId: session.activeTenantId,
    permission: PERMISSIONS.PRODUCT_VIEW,
  });

  return await getProducts({
    tenantId: context.tenantId,
    search,
    categoryId,
    page,
    limit,
  });
}

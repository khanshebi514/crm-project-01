import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";

import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";

import { PERMISSIONS } from "@/lib/security/permissions";

import { createProduct } from "@/lib/products/product-service";

import { getProducts } from "@/lib/products/product-query";

// Bounded list read (Speed Pass): powers the client cache-first
// products screen. limit is clamped to 200 so this can never become
// an unbounded full-table dump.
export async function GET(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.PRODUCT_VIEW,
    });

    const { searchParams } = new URL(request.url);

    const page = Math.max(1, Number(searchParams.get("page")) || 1);

    const limit = Math.min(
      200,

      Math.max(1, Number(searchParams.get("limit")) || 20),
    );

    const data = await getProducts({
      tenantId: context.tenantId,

      search: searchParams.get("q") || "",

      categoryId: searchParams.get("categoryId") || null,

      page,

      limit,
    });

    return NextResponse.json({
      success: true,

      products: data.products,

      total: data.total,

      page: data.page,

      limit: data.limit,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,

        message: error.message,
      },
      {
        status: error.status || 400,
      },
    );
  }
}

export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.PRODUCT_CREATE,
    });

    const body = await request.json();

    const product = await createProduct({
      tenantId: context.tenantId,

      categoryId: body.categoryId || null,

      baseUnitId: body.baseUnitId || null,

      name: body.name,

      sku: body.sku || null,
      purchasePrice: body.purchasePrice || null,
      salePrice: body.salePrice || null,

      barcode: body.barcode || null,

      minimumStock: body.minimumStock,

      trackStock: body.trackStock,

      productUnits: body.productUnits || [],
    });

    return NextResponse.json({
      success: true,

      product,
    });
  } catch (error) {
    console.error("CREATE PRODUCT ERROR", error);

    return NextResponse.json(
      {
        success: false,

        message: error.message,
      },
      {
        status: error.status || 400,
      },
    );
  }
}

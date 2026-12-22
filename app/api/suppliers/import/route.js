import { NextResponse } from "next/server";

import { getSessionCookie } from "@/lib/auth/cookies";
import { resolveSession } from "@/lib/auth/auth";

import { authorize } from "@/lib/security/authorize";
import { PERMISSIONS } from "@/lib/security/permissions";
import {
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { MAX_IMPORT_FILE_BYTES } from "@/lib/products/import/import-constants";

import { parseSupplierFile } from "@/lib/suppliers/import/supplier-import-parser";
import { importSuppliers } from "@/lib/suppliers/import/supplier-import-service";

export async function POST(request) {
  try {
    const token = await getSessionCookie();

    const session = await resolveSession(token);

    const context = await authorize({
      authenticatedUserId: session.user.id,

      activeTenantId: session.activeTenantId,

      permission: PERMISSIONS.SUPPLIER_CREATE,
    });

    const limit = checkRateLimit(`import:${context.tenantId}`, {
      limit: 10,
      windowMs: 60 * 60 * 1000,
    });
    if (!limit.allowed) return rateLimitResponse(limit);

    const formData = await request.formData();

    const file = formData.get("file");

    if (!file) {
      throw new Error("An .xlsx or .csv file is required");
    }

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      throw new Error("File is too large — the limit is 5 MB per import");
    }

    const buffer = await file.arrayBuffer();

    const suppliers = parseSupplierFile(Buffer.from(buffer));

    const report = await importSuppliers({
      tenantId: context.tenantId,

      suppliers,
    });

    return NextResponse.json({
      success: true,

      report,
    });
  } catch (error) {
    console.error("SUPPLIER IMPORT ERROR", error);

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

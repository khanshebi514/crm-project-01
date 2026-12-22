// Cleanup for the test data created by the old /api/internal/* test
// routes (removed in the security bundle). Those routes created throwaway
// tenants named "Offline Test ...", "Sale Sync Tenant ..." and
// "API Sync Test ...", users with @test.com emails, and a product called
// "Offline Sync Product" — which then showed up in the app.
//
// Usage:
//   node scripts/cleanup-test-data.mjs           # dry run — only lists
//   node scripts/cleanup-test-data.mjs --apply   # actually deletes
//
// Only tenants/users matching the test patterns are touched. Real shops
// are never matched: names must start with a test prefix and test users
// must have an @test.com email.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const APPLY = process.argv.includes("--apply");

const TENANT_PREFIXES = ["Offline Test ", "Sale Sync Tenant ", "API Sync Test "];

async function main() {
  const tenants = await prisma.tenant.findMany({
    where: {
      OR: TENANT_PREFIXES.map((prefix) => ({
        name: { startsWith: prefix },
      })),
    },

    select: {
      id: true,

      name: true,

      createdAt: true,

      _count: {
        select: {
          products: true,

          sales: true,

          customers: true,

          memberships: true,
        },
      },
    },
  });

  const testUsers = await prisma.user.findMany({
    where: {
      email: { endsWith: "@test.com" },
    },

    select: {
      id: true,

      email: true,

      name: true,
    },
  });

  console.log(`Test tenants found: ${tenants.length}`);

  for (const tenant of tenants) {
    console.log(
      `  - ${tenant.name} (${tenant.id}) — products: ${tenant._count.products}, sales: ${tenant._count.sales}, customers: ${tenant._count.customers}, members: ${tenant._count.memberships}`,
    );
  }

  console.log(`Test users found: ${testUsers.length}`);

  for (const user of testUsers) {
    console.log(`  - ${user.email} (${user.name})`);
  }

  if (!APPLY) {
    console.log(
      "\nDry run only. Re-run with --apply to delete the tenants above (and everything inside them) plus the test users.",
    );

    return;
  }

  for (const tenant of tenants) {
    const tenantId = tenant.id;

    const invoices = await prisma.subscriptionInvoice.findMany({
      where: {
        subscription: {
          tenantId,
        },
      },

      select: {
        id: true,
      },
    });

    await prisma.$transaction([
      prisma.subscriptionPayment.deleteMany({
        where: {
          invoiceId: { in: invoices.map((i) => i.id) },
        },
      }),

      prisma.subscriptionInvoice.deleteMany({
        where: {
          id: { in: invoices.map((i) => i.id) },
        },
      }),

      prisma.subscription.deleteMany({ where: { tenantId } }),

      prisma.stockMovement.deleteMany({ where: { tenantId } }),

      prisma.saleItem.deleteMany({ where: { tenantId } }),

      prisma.payment.deleteMany({ where: { tenantId } }),

      prisma.sale.deleteMany({ where: { tenantId } }),

      prisma.expense.deleteMany({ where: { tenantId } }),

      prisma.productUnit.deleteMany({
        where: {
          product: {
            tenantId,
          },
        },
      }),

      prisma.product.deleteMany({ where: { tenantId } }),

      prisma.customer.deleteMany({ where: { tenantId } }),

      prisma.supplier.deleteMany({ where: { tenantId } }),

      prisma.category.deleteMany({ where: { tenantId } }),

      prisma.unit.deleteMany({ where: { tenantId } }),

      prisma.syncOperation.deleteMany({ where: { tenantId } }),

      prisma.businessSettings.deleteMany({ where: { tenantId } }),

      prisma.membership.deleteMany({ where: { tenantId } }),

      prisma.tenant.delete({ where: { id: tenantId } }),
    ]);

    console.log(`Deleted tenant ${tenant.name}`);
  }

  if (testUsers.length) {
    await prisma.user.deleteMany({
      where: {
        id: { in: testUsers.map((u) => u.id) },
      },
    });

    console.log(`Deleted ${testUsers.length} test users`);
  }

  console.log("Cleanup complete.");
}

main()
  .catch((error) => {
    console.error(error);

    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

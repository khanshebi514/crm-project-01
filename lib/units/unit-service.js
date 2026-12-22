import prisma from "@/lib/db/prisma";

import { validateUnitInput } from "./unit-validation";

// LOW #37: "Kilogram", "kilogram" and " Kilogram " are the same unit;
// short codes are unique per shop too.
export function normalizeUnitName(name) {
  return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

export async function assertUnitAvailable({
  tenantId,
  name,
  shortCode,
  excludeId,
}) {
  const units = await prisma.unit.findMany({
    where: {
      tenantId,
      isActive: true,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { name: true, shortCode: true },
  });

  const wantedName = normalizeUnitName(name);
  const wantedCode = String(shortCode || "").trim().toUpperCase();

  if (units.some((u) => normalizeUnitName(u.name) === wantedName)) {
    throw new Error(`Unit "${name.trim()}" already exists`);
  }
  if (
    wantedCode &&
    units.some((u) => u.shortCode.trim().toUpperCase() === wantedCode)
  ) {
    throw new Error(`Short code "${wantedCode}" is already used by another unit`);
  }
}

export async function createUnit({
  tenantId,

  name,

  shortCode,
}) {
  validateUnitInput({
    name,

    shortCode,
  });

  await assertUnitAvailable({ tenantId, name, shortCode });

  return await prisma.unit.create({
    data: {
      tenantId,

      name: name.trim().replace(/\s+/g, " "),

      shortCode: shortCode.trim().toUpperCase(),
    },
  });
}

export async function deleteUnit({
  tenantId,

  unitId,
}) {
  // A unit that products still rely on cannot disappear — their selling
  // units and stock base would break.
  const [asBase, asSelling] = await Promise.all([
    prisma.product.count({
      where: {
        tenantId,

        baseUnitId: unitId,

        deletedAt: null,
      },
    }),

    prisma.productUnit.count({
      where: {
        tenantId,

        unitId,

        isActive: true,
      },
    }),
  ]);

  if (asBase > 0 || asSelling > 0) {
    throw new Error(
      "This unit is used by products — remove it from those products first",
    );
  }

  const result = await prisma.unit.updateMany({
    where: {
      id: unitId,

      tenantId,
    },

    data: {
      isActive: false,
    },
  });

  if (result.count === 0) {
    throw new Error("Unit not found");
  }

  return true;
}

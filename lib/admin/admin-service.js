import prisma from "@/lib/db/prisma";

// Platform-level administration (the software owner's view across ALL
// tenants). Access is guarded by a PlatformAdmin row — see
// lib/auth/route-access.js (requireAdmin) and scripts/make-admin.mjs.

export async function logAdminAction({
  adminUserId,

  action,

  entityType,

  entityId,

  description,
}) {
  try {
    const admin = await prisma.platformAdmin.findUnique({
      where: {
        userId: adminUserId,
      },
    });

    await prisma.platformAudit.create({
      data: {
        platformAdminId: admin?.id ?? null,

        action,

        entityType,

        entityId: entityId ?? null,

        description: description ?? null,
      },
    });
  } catch (error) {
    // Auditing must never break the action itself.
    console.error("ADMIN AUDIT LOG FAILED", error);
  }
}

export async function getPlatformOverview() {
  const [
    users,
    tenants,
    activeSubscriptions,
    trialingSubscriptions,
    plans,
    recentTenants,
    recentUsers,
  ] = await Promise.all([
    prisma.user.count({
      where: {
        deletedAt: null,
      },
    }),

    prisma.tenant.count({
      where: {
        deletedAt: null,
      },
    }),

    prisma.subscription.findMany({
      where: {
        status: "ACTIVE",
      },

      include: {
        plan: true,
      },
    }),

    prisma.subscription.count({
      where: {
        status: "TRIALING",
      },
    }),

    prisma.plan.count({
      where: {
        isActive: true,
        deletedAt: null,
      },
    }),

    prisma.tenant.findMany({
      where: {
        deletedAt: null,
      },

      orderBy: {
        createdAt: "desc",
      },

      take: 5,

      include: {
        subscriptions: {
          orderBy: {
            createdAt: "desc",
          },

          take: 1,

          include: {
            plan: true,
          },
        },
      },
    }),

    prisma.user.findMany({
      where: {
        deletedAt: null,
      },

      orderBy: {
        createdAt: "desc",
      },

      take: 5,

      select: {
        id: true,

        name: true,

        email: true,

        createdAt: true,
      },
    }),
  ]);

  const monthlyRevenue = activeSubscriptions.reduce((sum, sub) => {
    const price = Number(sub.plan.price);

    return sum + (sub.plan.billingInterval === "YEARLY" ? price / 12 : price);
  }, 0);

  return {
    users,

    tenants,

    activeSubscriptions: activeSubscriptions.length,

    trialingSubscriptions,

    plans,

    monthlyRevenue: Math.round(monthlyRevenue * 100) / 100,

    recentTenants: recentTenants.map((tenant) => ({
      id: tenant.id,

      name: tenant.name,

      isActive: tenant.isActive,

      createdAt: tenant.createdAt,

      planName: tenant.subscriptions[0]?.plan.name ?? "—",

      subscriptionStatus: tenant.subscriptions[0]?.status ?? "NONE",
    })),

    recentUsers,
  };
}

export async function listAdminUsers(search = "") {
  const query = search.trim();

  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,

      ...(query
        ? {
            OR: [
              {
                email: {
                  contains: query,
                  mode: "insensitive",
                },
              },

              {
                name: {
                  contains: query,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    },

    orderBy: {
      createdAt: "desc",
    },

    take: 200,

    include: {
      platformAdmin: true,

      memberships: {
        include: {
          tenant: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  return users.map((user) => ({
    id: user.id,

    name: user.name,

    email: user.email,

    phone: user.phone,

    isActive: user.isActive,

    isPlatformAdmin: Boolean(user.platformAdmin?.isActive),

    createdAt: user.createdAt,

    shops: user.memberships.map((m) => ({
      tenantName: m.tenant.name,

      role: m.role,

      status: m.status,
    })),
  }));
}

export async function listAdminTenants() {
  const tenants = await prisma.tenant.findMany({
    where: {
      deletedAt: null,
    },

    orderBy: {
      createdAt: "desc",
    },

    take: 200,

    include: {
      memberships: {
        include: {
          user: {
            select: {
              name: true,

              email: true,
            },
          },
        },
      },

      subscriptions: {
        orderBy: {
          createdAt: "desc",
        },

        take: 1,

        include: {
          plan: true,
        },
      },

      _count: {
        select: {
          customers: true,

          products: true,

          sales: true,
        },
      },
    },
  });

  return tenants.map((tenant) => {
    const owner = tenant.memberships.find((m) => m.role === "OWNER");

    const sub = tenant.subscriptions[0];

    return {
      id: tenant.id,

      name: tenant.name,

      isActive: tenant.isActive,

      createdAt: tenant.createdAt,

      ownerName: owner?.user.name ?? "—",

      ownerEmail: owner?.user.email ?? "—",

      members: tenant.memberships.length,

      customers: tenant._count.customers,

      products: tenant._count.products,

      sales: tenant._count.sales,

      subscription: sub
        ? {
            id: sub.id,

            planName: sub.plan.name,

            status: sub.status,

            currentPeriodEnd: sub.currentPeriodEnd,

            trialEndsAt: sub.trialEndsAt,
          }
        : null,
    };
  });
}

export async function listAdminSubscriptions() {
  const subscriptions = await prisma.subscription.findMany({
    orderBy: {
      createdAt: "desc",
    },

    take: 200,

    include: {
      tenant: {
        select: {
          name: true,
        },
      },

      plan: true,
    },
  });

  return subscriptions.map((sub) => ({
    id: sub.id,

    tenantName: sub.tenant.name,

    planId: sub.planId,

    planName: sub.plan.name,

    planPrice: Number(sub.plan.price),

    billingInterval: sub.plan.billingInterval,

    status: sub.status,

    startedAt: sub.startedAt,

    currentPeriodEnd: sub.currentPeriodEnd,

    trialEndsAt: sub.trialEndsAt,
  }));
}

export async function listAdminPlans() {
  const plans = await prisma.plan.findMany({
    where: {
      deletedAt: null,
    },

    orderBy: {
      price: "asc",
    },

    include: {
      _count: {
        select: {
          subscriptions: true,
        },
      },
    },
  });

  return plans.map((plan) => ({
    id: plan.id,

    name: plan.name,

    code: plan.code,

    price: Number(plan.price),

    billingInterval: plan.billingInterval,

    isActive: plan.isActive,

    isDefault: plan.isDefault,

    trialDays: plan.trialDays,

    subscribers: plan._count.subscriptions,
  }));
}

export const SUBSCRIPTION_STATUSES = [
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
  "EXPIRED",
  "SUSPENDED",
];

export const MAX_EXTEND_DAYS = 366;

export async function updateSubscriptionAsAdmin({
  adminUserId,
  subscriptionId,
  planId,
  status,
  extendDays,
}) {
  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
  });

  if (!subscription) {
    throw new Error("Subscription not found");
  }

  // LOW #38 validation: status must be a real enum value, plan must
  // exist and be active, extension is bounded, and ACTIVE always
  // ends up with a period end.
  if (status !== undefined && !SUBSCRIPTION_STATUSES.includes(status)) {
    throw new Error("Invalid subscription status");
  }

  let days = null;
  if (extendDays !== undefined && extendDays !== null && extendDays !== "") {
    days = Number(extendDays);
    if (!Number.isInteger(days) || days < 1 || days > MAX_EXTEND_DAYS) {
      throw new Error(
        `Extension days must be a whole number between 1 and ${MAX_EXTEND_DAYS}`,
      );
    }
  }

  if (planId && planId !== subscription.planId) {
    const plan = await prisma.plan.findFirst({
      where: { id: planId, isActive: true, deletedAt: null },
    });
    if (!plan) {
      throw new Error("Plan not found or inactive");
    }
  }

  const data = {};
  const changes = [];
  const now = new Date();

  if (planId && planId !== subscription.planId) {
    data.planId = planId;
    changes.push("plan changed");
  }

  if (status && status !== subscription.status) {
    data.status = status;
    changes.push(`status → ${status}`);

    if (status === "CANCELED") {
      data.canceledAt = now;
    }

    if (status === "ACTIVE") {
      data.canceledAt = null;
      if (!subscription.currentPeriodStart) {
        data.currentPeriodStart = now;
      }
      // ACTIVE with no (or an expired) period end is not allowed:
      // default to +30 days unless an extension below sets it.
      if (
        !days &&
        (!subscription.currentPeriodEnd || subscription.currentPeriodEnd <= now)
      ) {
        data.currentPeriodStart = data.currentPeriodStart || now;
        data.currentPeriodEnd = new Date(
          now.getTime() + 30 * 24 * 60 * 60 * 1000,
        );
        changes.push("period end set +30 days");
      }
    }
  }

  if (days) {
    const base =
      subscription.currentPeriodEnd && subscription.currentPeriodEnd > now
        ? subscription.currentPeriodEnd
        : now;

    data.currentPeriodEnd = new Date(
      base.getTime() + days * 24 * 60 * 60 * 1000,
    );
    if (!subscription.currentPeriodStart && !data.currentPeriodStart) {
      data.currentPeriodStart = now;
    }
    changes.push(`extended +${days} days`);
  }

  if (!Object.keys(data).length) {
    throw new Error("Nothing to change");
  }

  const updated = await prisma.subscription.update({
    where: { id: subscriptionId },
    data,
  });

  await logAdminAction({
    adminUserId,
    action: "UPDATE",
    entityType: "Subscription",
    entityId: subscriptionId,
    description: changes.join(", "),
  });

  return updated;
}

export async function setTenantActiveAsAdmin({
  adminUserId,

  tenantId,

  isActive,
}) {
  if (typeof isActive !== "boolean") {
    throw new Error("isActive (true/false) is required");
  }
  const existingTenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true },
  });
  if (!existingTenant) throw new Error("Tenant not found");

  const tenant = await prisma.tenant.update({
    where: {
      id: tenantId,
    },

    data: {
      isActive,
    },
  });

  await logAdminAction({
    adminUserId,

    action: isActive ? "ACTIVATE" : "SUSPEND",

    entityType: "Tenant",

    entityId: tenantId,

    description: `Tenant ${tenant.name} ${isActive ? "activated" : "suspended"}`,
  });

  return tenant;
}

export async function setUserActiveAsAdmin({
  adminUserId,

  userId,

  isActive,
}) {
  if (typeof isActive !== "boolean") {
    throw new Error("isActive (true/false) is required");
  }
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!existingUser) throw new Error("User not found");

  if (adminUserId === userId && !isActive) {
    throw new Error("You cannot deactivate your own admin account");
  }

  const user = await prisma.user.update({
    where: {
      id: userId,
    },

    data: {
      isActive,
    },
  });

  await logAdminAction({
    adminUserId,

    action: isActive ? "ACTIVATE" : "DISABLE",

    entityType: "User",

    entityId: userId,

    description: `User ${user.email} ${isActive ? "activated" : "deactivated"}`,
  });

  return user;
}

export async function listAuditLogs(limit = 100) {
  const logs = await prisma.platformAudit.findMany({
    orderBy: {
      createdAt: "desc",
    },

    take: limit,

    include: {
      platformAdmin: {
        include: {
          user: {
            select: {
              email: true,
            },
          },
        },
      },
    },
  });

  return logs.map((log) => ({
    id: log.id,

    action: log.action,

    entityType: log.entityType,

    entityId: log.entityId,

    description: log.description,

    adminEmail: log.platformAdmin?.user.email ?? "—",

    createdAt: log.createdAt,
  }));
}

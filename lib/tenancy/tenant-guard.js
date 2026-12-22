import {
  AuthenticationRequiredError,
  FeatureUnavailableError,
  MembershipInactiveError,
  MembershipRequiredError,
  PermissionDeniedError,
  SubscriptionExpiredError,
  TenantUnavailableError,
} from "@/lib/tenancy/tenant-errors";

import { roleHasPermission } from "@/lib/security/permissions";

import { tenantHasFeature } from "@/lib/security/features";

export function requireTenantContext(
  context,
  { allowExpiredSubscription = false } = {},
) {
  if (!context) {
    throw new AuthenticationRequiredError();
  }

  if (!context.userId) {
    throw new AuthenticationRequiredError();
  }

  if (!context.tenantId) {
    throw new MembershipRequiredError();
  }

  if (context.membershipStatus !== "ACTIVE") {
    throw new MembershipInactiveError();
  }

  if (!context.tenant?.isActive) {
    throw new TenantUnavailableError();
  }

  if (!context.subscription && !allowExpiredSubscription) {
    throw new SubscriptionExpiredError();
  }

  return context;
}

export function requirePermission(
  context,
  permission,
  { allowExpiredSubscription = false } = {},
) {
  requireTenantContext(context, { allowExpiredSubscription });

  if (!roleHasPermission(context.role, permission)) {
    throw new PermissionDeniedError(permission);
  }

  return context;
}

export function requireFeature(
  context,
  featureKey,
  { allowExpiredSubscription = false } = {},
) {
  requireTenantContext(context, { allowExpiredSubscription });

  if (!tenantHasFeature(context, featureKey)) {
    throw new FeatureUnavailableError(featureKey);
  }

  return context;
}

export function requireTenantAccess(
  context,
  { permission = null, feature = null, allowExpiredSubscription = false } = {},
) {
  requireTenantContext(context, { allowExpiredSubscription });

  if (feature) {
    requireFeature(context, feature, { allowExpiredSubscription });
  }

  if (permission) {
    requirePermission(context, permission, { allowExpiredSubscription });
  }

  return context;
}

import UnitForm from "@/components/units/UnitForm";
import UnitList from "@/components/units/UnitList";

import { getUnitsServer } from "@/lib/units/unit-page-query";

export default async function UnitsPage() {
  const units = await getUnitsServer();

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">Units</h1>

        <p className="text-sm text-text-secondary">
          Manage product measurement units
        </p>
      </div>

      <UnitForm />

      <UnitList units={units} />
    </div>
  );
}

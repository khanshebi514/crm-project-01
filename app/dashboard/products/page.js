import ProductForm from "@/components/products/ProductForm";
import ProductsCacheList from "@/components/products/ProductsCacheList";
import ProductExportButton from "@/components/products/ProductExportButton";
import ProductImportButton from "@/components/products/ProductImportButton";

// Speed Pass: the product list is cache-first on the client
// (ProductsCacheList) — this page no longer waits on a database query
// per navigation. The form and export/import actions are unchanged.
export default function ProductsPage() {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Products</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ProductExportButton />
            <ProductImportButton />
          </div>
        </div>

        <p className="text-sm text-text-secondary">
          Manage your products and pricing
        </p>
      </div>

      <ProductForm />

      <ProductsCacheList />
    </div>
  );
}

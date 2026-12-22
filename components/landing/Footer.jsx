import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-4">
        <div>
          <p className="text-lg font-bold">SAI Business Platform</p>

          <p className="mt-3 text-sm text-text-secondary">
            Smart business management for shop owners — products, inventory,
            sales and customers in one simple dashboard.
          </p>
        </div>

        <div>
          <p className="font-semibold">Product</p>

          <ul className="mt-3 space-y-2 text-sm text-text-secondary">
            <li>
              <Link href="/#features" className="hover:text-text-primary">
                Features
              </Link>
            </li>

            <li>
              <Link href="/pricing" className="hover:text-text-primary">
                Pricing
              </Link>
            </li>

            <li>
              <Link href="/#about" className="hover:text-text-primary">
                About
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-semibold">Account</p>

          <ul className="mt-3 space-y-2 text-sm text-text-secondary">
            <li>
              <Link href="/login" className="hover:text-text-primary">
                Login
              </Link>
            </li>

            <li>
              <Link href="/register" className="hover:text-text-primary">
                Create account
              </Link>
            </li>

            <li>
              <Link href="/dashboard" className="hover:text-text-primary">
                Dashboard
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-semibold">Legal</p>

          <ul className="mt-3 space-y-2 text-sm text-text-secondary">
            <li>
              <Link href="/privacy" className="hover:text-text-primary">
                Privacy Policy
              </Link>
            </li>

            <li>
              <Link href="/terms" className="hover:text-text-primary">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border py-5 text-center text-sm text-text-secondary">
        © {new Date().getFullYear()} SAI Business Platform. All rights reserved.
      </div>
    </footer>
  );
}

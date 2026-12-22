import Navbar from "@/components/landing/Navbar";

import Footer from "@/components/landing/Footer";

export const metadata = {
  title: "Terms of Service — SAI Business Platform",
};

export default function TermsPage() {
  return (
    <>
      <Navbar />

      <main className="mx-auto max-w-3xl space-y-5 px-6 py-16 text-text-secondary">
        <h1 className="text-3xl font-bold text-text-primary">
          Terms of Service
        </h1>

        <p>
          By creating an account on SAI Business Platform you agree to these
          terms.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">The service</h2>

        <p>
          SAI provides business management tools — products, inventory, sales,
          customers, suppliers and reports — as a cloud subscription. Features
          depend on the plan you choose.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">
          Your account and data
        </h2>

        <p>
          You are responsible for your login details and for the accuracy of
          the business data you enter. Your data belongs to you; we only
          process it to provide the service.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">
          Subscriptions and payments
        </h2>

        <p>
          Paid plans are billed in Pakistani Rupees (PKR) for the period shown
          on the Pricing page. A subscription stays active until the end of its
          paid period; you may cancel at any time and keep using the service
          until that period ends.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">
          Acceptable use
        </h2>

        <p>
          Do not use SAI for unlawful activity, do not attempt to access other
          customers&apos; data, and do not try to disrupt the service.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">Liability</h2>

        <p>
          We work hard to keep SAI reliable and your data safe, and we keep
          regular backups. The service is provided &quot;as is&quot;; our
          liability is limited to the amount you paid for the current
          subscription period.
        </p>

        <p className="text-sm">
          These terms may be updated; continued use of SAI after an update
          means you accept the new terms.
        </p>
      </main>

      <Footer />
    </>
  );
}

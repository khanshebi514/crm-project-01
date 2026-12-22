import Navbar from "@/components/landing/Navbar";

import PricingPreview from "@/components/landing/PricingPreview";

import Footer from "@/components/landing/Footer";

export const metadata = {
  title: "Pricing — SAI Business Platform",
  description:
    "Simple PKR pricing for shop owners. Starter ₨2,000/month and Business ₨5,000/month, with two months free on yearly billing.",
};

export default function PricingPage() {
  return (
    <>
      <Navbar />

      <main>
        <PricingPreview />

        <section className="mx-auto max-w-3xl px-6 pb-20 text-center">
          <h2 className="text-2xl font-bold">Every plan includes</h2>

          <p className="mt-4 text-text-secondary">
            Cloud access from any device, secure login for you and your staff,
            Excel import &amp; export, offline mode with automatic sync, and
            regular updates. Prices are in Pakistani Rupees (PKR). You can
            upgrade, downgrade or cancel whenever you like — your business data
            always stays yours.
          </p>
        </section>
      </main>

      <Footer />
    </>
  );
}

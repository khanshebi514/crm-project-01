import Navbar from "@/components/landing/Navbar";

import Footer from "@/components/landing/Footer";

export const metadata = {
  title: "Privacy Policy — SAI Business Platform",
};

export default function PrivacyPage() {
  return (
    <>
      <Navbar />

      <main className="mx-auto max-w-3xl space-y-5 px-6 py-16 text-text-secondary">
        <h1 className="text-3xl font-bold text-text-primary">Privacy Policy</h1>

        <p>
          SAI Business Platform (&quot;SAI&quot;) lets shop owners manage their
          products, inventory, sales and customers. This policy explains what
          data we store and why.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">
          Data we store
        </h2>

        <p>
          Your account details (name, email, phone), your business data
          (products, stock, sales, customers and suppliers that you enter), and
          basic session information needed to keep you signed in securely.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">
          How we use it
        </h2>

        <p>
          Only to run the service for you: showing your dashboard, syncing your
          offline changes, calculating reports and providing support. We do not
          sell your data, and your business records are never shared with other
          customers — every account can only access its own business.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">Security</h2>

        <p>
          Passwords are stored hashed, sessions are protected, and access to
          every record is checked against your account on each request.
        </p>

        <h2 className="text-xl font-semibold text-text-primary">
          Your choices
        </h2>

        <p>
          You can export your products and customers at any time from the
          dashboard. If you close your account, contact us and we will delete
          your business data.
        </p>

        <p className="text-sm">
          This policy may be updated as the service grows; the current version
          always lives on this page.
        </p>
      </main>

      <Footer />
    </>
  );
}

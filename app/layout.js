import { Geist } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/context/ToastProvider";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  metadataBase: new URL("https://crm-project-01-one.vercel.app"),
  title: "SAI Business Platform",
  description:
    "Smart business management platform for shop owners to manage products, sales, inventory and customers.",
  openGraph: {
    title: "SAI Business Platform",
    description:
      "Manage products, inventory, sales and customers from one simple dashboard — built for shop owners in Pakistan.",
    type: "website",
    siteName: "SAI Business Platform",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

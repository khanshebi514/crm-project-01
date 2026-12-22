"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

export default function MobileMenu({ children }) {
  const [open, setOpen] = useState(false);

  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", {
      method: "POST",
    });

    // Same local-data wipe as the desktop sidebar logout.
    const { clearAllLocalData } = await import(
      "@/lib/offline/cache/cache-store"
    );

    const { resetClientSession } = await import(
      "@/lib/offline/cache/client-session"
    );

    await clearAllLocalData();

    resetClientSession();

    setOpen(false);

    router.push("/login");

    router.refresh();
  }

  return (
    <div className="md:hidden">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Open menu"
        className="
          flex
          min-h-[44px]
          min-w-[44px]
          items-center
          justify-center
          rounded-md
          border
          border-border
          px-3
          py-2
          text-text-secondary
          hover:bg-surface-muted
        "
      >
        ☰
      </button>

      {open && (
        <div
          className="
          fixed
          inset-0
          z-50
          bg-background
        "
        >
          <div
            className="
            flex
            h-full
            flex-col
            border-r
            border-border
            bg-surface
            p-5
          "
          >
            <div
              className="
              mb-6
              flex
              items-center
              justify-between
            "
            >
              <h2
                className="
                text-xl
                font-bold
                text-text-primary
              "
              >
                SAI
              </h2>

              <button
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="
                  flex
                  min-h-[44px]
                  min-w-[44px]
                  items-center
                  justify-center
                  text-text-secondary
                "
              >
                ✕
              </button>
            </div>

            <div onClick={() => setOpen(false)}>{children}</div>

            <div className="mt-auto pt-6">
              <button
                onClick={logout}
                className="
                  w-full
                  rounded-md
                  border
                  border-border
                  px-4
                  py-3
                  text-sm
                  font-medium
                  text-text-secondary
                "
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

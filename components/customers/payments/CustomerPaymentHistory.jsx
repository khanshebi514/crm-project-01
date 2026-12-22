export default function CustomerPaymentHistory({ payments = [] }) {
  return (
    <section
      className="
      rounded-xl
      border
      border-border
      bg-surface
      p-6
      "
    >
      <h2 className="font-semibold">Payment History</h2>

      {payments.length === 0 ? (
        <p
          className="
          mt-4
          text-sm
          text-text-secondary
          "
        >
          No payments recorded yet.
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          {payments.map((payment) => (
            <div
              key={payment.id}
              className="
              flex
              items-center
              justify-between
              rounded-lg
              border
              border-border
              p-4
              "
            >
              <div>
                <p className="font-medium">
                  {payment.method}
                  {payment.status && payment.status !== "COMPLETED" && (
                    <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                      {payment.status} — not received
                    </span>
                  )}
                </p>

                <p
                  className="
                  text-sm
                  text-text-secondary
                  "
                >
                  {payment.paidAt
                    ? new Date(payment.paidAt).toLocaleDateString()
                    : new Date(payment.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div
                className="
                font-semibold
                "
              >
                <span
                  className={
                    payment.status && payment.status !== "COMPLETED"
                      ? "text-text-muted line-through"
                      : ""
                  }
                >
                  Rs {Number(payment.amount).toFixed(2)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

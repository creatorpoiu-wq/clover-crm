"use client";

import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { useState, useRef, useEffect } from "react";
import type { SupportedCurrency } from "@/lib/currency";

interface PayPalCheckoutButtonProps {
  clientId: string;
  amount: number;
  currency?: SupportedCurrency;
  description?: string;
  onSuccess: (details: any) => void;
  onError: (error: any) => void;
}

export default function PayPalCheckoutButton({
  clientId,
  amount,
  currency = "USD",
  description,
  onSuccess,
  onError,
}: PayPalCheckoutButtonProps) {
  const [isPending, setIsPending] = useState(true);
  const amountRef = useRef(amount);
  const descRef = useRef(description);
  const currencyRef = useRef<SupportedCurrency>(currency);

  useEffect(() => {
    amountRef.current = amount;
    descRef.current = description;
    currencyRef.current = currency;
  }, [amount, description, currency]);

  if (!clientId) return null;

  return (
    <PayPalScriptProvider
      key={`${clientId}-${currency}`}
      options={{ clientId: clientId, currency, intent: "capture" }}
    >
      <div style={{ position: 'relative', minHeight: 150, zIndex: 1 }}>
        {isPending && <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: '#64748b', fontSize: '0.875rem' }}>Loading PayPal securely...</div>}
        <PayPalButtons
          forceReRender={[amount.toFixed(2), description, currency]}
          style={{ layout: "vertical", shape: "rect", label: "pay" }}
          onInit={() => setIsPending(false)}
          createOrder={(data, actions) => {
            return actions.order.create({
              intent: "CAPTURE",
              purchase_units: [
                {
                  description: descRef.current || "Invoice Payment",
                  amount: {
                    currency_code: currencyRef.current || "USD",
                    value: Number(amountRef.current).toFixed(2),
                  },
                },
              ],
            });
          }}
          onApprove={async (data, actions) => {
            if (!actions.order) return;
            try {
              const details = await actions.order.capture();
              onSuccess(details);
            } catch (err) {
              onError(err);
            }
          }}
          onError={(err) => {
            onError(err);
          }}
        />
      </div>
    </PayPalScriptProvider>
  );
}

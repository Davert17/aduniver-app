"use client";

const CLIENT_BALANCE_UPDATED_EVENT = "client-balance-updated";

export function emitClientBalanceUpdated(balance: number) {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(
    new CustomEvent(CLIENT_BALANCE_UPDATED_EVENT, {
      detail: { balance },
    })
  );
}

export function subscribeClientBalanceUpdated(onUpdate: (balance: number) => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handler = (event: Event) => {
    const customEvent = event as CustomEvent<{ balance?: number }>;
    const nextBalance = Number(customEvent.detail?.balance);
    if (Number.isFinite(nextBalance)) {
      onUpdate(nextBalance);
    }
  };

  window.addEventListener(CLIENT_BALANCE_UPDATED_EVENT, handler as EventListener);
  return () => {
    window.removeEventListener(CLIENT_BALANCE_UPDATED_EVENT, handler as EventListener);
  };
}

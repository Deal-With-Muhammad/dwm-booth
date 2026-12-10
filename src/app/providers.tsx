"use client";

import { Toast } from "@heroui/react";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toast.Provider placement="top" width="min(460px, calc(100vw - 32px))" />
    </>
  );
}

"use client";

import { Toast } from "@heroui/react";
import { SignInSheet } from "@/components/sign-in";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <SignInSheet />
      <Toast.Provider placement="top" width="min(460px, calc(100vw - 32px))" />
    </>
  );
}

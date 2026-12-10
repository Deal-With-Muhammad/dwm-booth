"use client";

import { useEffect } from "react";
import { Toast } from "@heroui/react";
import { SignInSheet } from "@/components/sign-in";
import { preloadPapers } from "@/booth/paper";
import { preloadStickers } from "@/booth/stickers";
import { USED_STICKERS } from "@/templates/templates";

export function Providers({ children }: { children: React.ReactNode }) {
  // The card stock is shared by every strip on the page; fetch it once up front
  // so a gallery of fifty designs does not change texture one tile at a time.
  useEffect(() => {
    void preloadPapers();
    void preloadStickers(USED_STICKERS);
  }, []);

  return (
    <>
      {children}
      <SignInSheet />
      <Toast.Provider placement="top" width="min(460px, calc(100vw - 32px))" />
    </>
  );
}

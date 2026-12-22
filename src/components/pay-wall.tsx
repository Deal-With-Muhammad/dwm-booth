"use client";

import { Button, Modal, toast } from "@heroui/react";
import { FRAMES } from "@/frames/frames";
import { account, useAccount } from "@/client/account";

/**
 * A look at the paid frames, remembered on this device only. It stands in until
 * card payments exist; the real answer is `user.plus` on the account.
 */
export const PREVIEW_KEY = "booth.plus.preview";

export function PayWall({ open, onClose, onPreview }: { open: boolean; onClose: () => void; onPreview: () => void }) {
  const { user } = useAccount();
  const paid = FRAMES.filter((f) => f.premium);
  return (
    <Modal.Backdrop isOpen={open} onOpenChange={(v) => !v && onClose()}>
      <Modal.Container placement="center" size="sm">
        <Modal.Dialog aria-label="Unlock the paid frames" className="sheet">
          <Modal.CloseTrigger />
          <Modal.Header><Modal.Heading className="pr-9 text-[22px] font-extrabold leading-tight">All {paid.length} paid frames, $4 once</Modal.Heading></Modal.Header>
          <Modal.Body>
            <div className="mt-1 grid grid-cols-4 gap-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {paid.slice(0, 8).map((f) => <img key={f.id} src={`/frames/${f.id}-t.webp`} alt={f.name} className="aspect-[9/16] w-full object-cover" />)}
            </div>
            <p className="mt-4 text-[15px] leading-snug text-[#555]">
              Not a subscription. Card payments aren&apos;t switched on yet, so for now they&apos;re free on this device.
            </p>
          </Modal.Body>
          <Modal.Footer className="flex gap-2">
            {!user && <Button className="btn-line" onPress={() => { onClose(); account.open(); }}>Sign in</Button>}
            <Button
              className="btn-red flex-1"
              onPress={() => {
                localStorage.setItem(PREVIEW_KEY, "1");
                onPreview();
                onClose();
                toast.success("Unlocked on this device");
              }}
            >
              Try them now
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/**
 * Welcome modal shown once per homepage load. Only activates on the root
 * route (`/`). Mounted globally from the root layout; the open state is
 * initialized to `false` and flipped to `true` inside a `useEffect` so SSR
 * and client hydration stay in sync (no modal markup is emitted server-side).
 */
export function WelcomeModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isHomepage = pathname === "/";

  useEffect(() => {
    setOpen(isHomepage);
  }, [isHomepage]);

  if (!isHomepage) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md gap-6 p-6 text-center sm:p-8">
        <DialogTitle>Welcome to the dotCMS Developer Center</DialogTitle>
        <DialogDescription className="text-base leading-relaxed">
          Explore documentation, developer resources, API references, and
          learning materials to start building with dotCMS.
        </DialogDescription>
        <div className="flex justify-center">
          <Button variant="default" size="lg" onClick={() => setOpen(false)}>
            Start exploring
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
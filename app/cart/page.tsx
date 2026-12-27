"use client";
import { useEffect } from "react";
import { useStore } from "@/components/providers/StoreProvider";
export default function CartPage() {
  const { setCartOpen } = useStore();
  useEffect(() => { setCartOpen(true); }, [setCartOpen]);
  return <div className="flex min-h-[60vh] items-center justify-center pt-16 text-sm text-neutral-500">Opening your bag…</div>;
}

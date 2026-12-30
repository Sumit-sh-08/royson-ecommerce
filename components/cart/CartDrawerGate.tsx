"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useStore } from "@/components/providers/StoreProvider";

// Loaded on demand: the cart drawer chunk (and its animation code) is only
// fetched after the bag is opened for the first time, keeping the initial
// page bundle smaller on mobile and desktop. Once opened it stays mounted
// so the close animation keeps working.
const CartDrawer = dynamic(
  () => import("./CartDrawer").then((m) => m.CartDrawer),
  { ssr: false },
);

export function CartDrawerGate() {
  const { cartOpen } = useStore();
  const [mounted, setMounted] = useState(false);
  if (cartOpen && !mounted) setMounted(true);
  return mounted ? <CartDrawer /> : null;
}

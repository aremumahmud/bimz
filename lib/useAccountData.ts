"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";

export type Booking = {
  id: string;
  appointment_type: string | null;
  appointment_when: string | null;
  product_handle: string | null;
  is_custom: boolean;
  is_medical: boolean;
  status: string;
  created_at: string;
  /** booking details; purpose "aftercare" marks a maintenance / fit-adjustment visit */
  details?: { purpose?: string; aftercare?: { need?: string | null; piece?: string | null } | null } | null;
};

export type CustomBuild = {
  id: string;
  share_code: string | null;
  selections: { touched?: number[] } & Record<string, unknown>;
  estimate: { low?: number; high?: number; mid?: number; summary?: string } | null;
  created_at: string;
};

export type Journey = {
  id: string;
  shopify_order_name: string | null;
  stage: string;
  fulfilment_status: string;
  final_price: number | null;
  delivered_at: string | null;
  created_at: string;
};

/** Bookings + custom builds for the signed-in user (RLS-scoped). */
export function useAccountData() {
  const { user, ready: authReady } = useAuth();
  const [supabase] = useState(() => createClient());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [builds, setBuilds] = useState<CustomBuild[]>([]);
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setBookings([]);
      setBuilds([]);
      setJourneys([]);
      setReady(true);
      return;
    }
    let active = true;
    setReady(false);
    (async () => {
      // Attach any guest consultations booked with this (confirmed) email, once per session.
      try {
        const k = `bimz-linked-${user.id}`;
        if (!sessionStorage.getItem(k)) {
          await fetch("/api/account/link-bookings", { method: "POST" });
          sessionStorage.setItem(k, "1");
        }
      } catch {
        /* linking is best-effort */
      }
      const [b, c, j] = await Promise.all([
        // Own rows only: staff can read every journey under RLS, but My Bimz is personal.
        supabase.from("bookings").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("custom_builds").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("order_journeys").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      setBookings((b.data as Booking[]) ?? []);
      setBuilds((c.data as CustomBuild[]) ?? []);
      setJourneys((j.data as Journey[]) ?? []);
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [authReady, user, supabase]);

  return { bookings, builds, journeys, ready };
}

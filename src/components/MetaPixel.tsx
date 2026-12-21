"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { PIXEL_LIVE_HOSTS, track } from "@/lib/pixel";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

/**
 * Meta (Facebook) Pixel: base code + a PageView on every client-side page change.
 * Loads only on the live domain (see PIXEL_LIVE_HOSTS) and never on /admin, so localhost and preview
 * copies stay out of the ad data even if NEXT_PUBLIC_META_PIXEL_ID is set there.
 */
export function MetaPixel() {
  const pathname = usePathname();
  const first = useRef(true);
  const skip = !PIXEL_ID || !/^\d+$/.test(PIXEL_ID) || pathname.startsWith("/admin");

  useEffect(() => {
    if (skip) return;
    // The base code already sends the first PageView; only track later in-app navigations.
    if (first.current) {
      first.current = false;
      return;
    }
    track("PageView");
  }, [pathname, skip]);

  if (skip) return null;
  const hosts = JSON.stringify(PIXEL_LIVE_HOSTS);
  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`if (${hosts}.indexOf(window.location.hostname) !== -1) {!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL_ID}');fbq('track','PageView');}`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img height="1" width="1" style={{ display: "none" }} alt="" src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`} />
      </noscript>
    </>
  );
}

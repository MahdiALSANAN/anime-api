"use client";
import { Notice } from "@/components/ui/primitives";
import { openLocationDialog } from "./location-dialog";

export function DefaultLocationNotice({ cityName }: { cityName: string }) {
  return (
    <Notice icon="MapPin" className="mb-6">
      نعرض {cityName} كموقع افتراضي.{" "}
      <button onClick={openLocationDialog} className="font-semibold underline">
        حدد موقعك
      </button>{" "}
      لنتائج أدق.
    </Notice>
  );
}

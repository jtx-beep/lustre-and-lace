"use client";

import { useState } from "react";
import { saveBannerAction } from "@/lib/admin/promo-actions";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";
import { MediaPickerButton } from "./MediaPicker";
import type { PromoBanner } from "@/lib/types";

export const PLACEMENTS: Record<PromoBanner["placement"], string> = {
  home_strip: "Homepage strip (under the hero)",
  home_hero: "Homepage feature",
  shop_top: "Top of the shop page",
};

export function BannerForm({ banner, toLocal }: { banner?: PromoBanner; toLocal: { starts: string; ends: string } }) {
  const [image, setImage] = useState(banner?.image_url ?? "");
  const { state, pending, onSubmit } = useActionForm(saveBannerAction, {
    onSuccess: (form) => {
      if (banner) return;
      form?.reset();
      setImage("");
    },
  });
  const k = banner?.id ?? "new";
  const fe = state.fieldErrors ?? {};
  const E = ({ f }: { f: string }) => (fe[f] ? <p className="mt-1 text-xs text-ad-bad">{fe[f]}</p> : null);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
      {banner && <input type="hidden" name="id" value={banner.id} />}
      <input type="hidden" name="image_url" value={image} />
      <div className="sm:col-span-2">
        <label className="ad-label" htmlFor={`b-title-${k}`}>Title</label>
        <input id={`b-title-${k}`} name="title" className="ad-input" defaultValue={banner?.title} />
        <E f="title" />
      </div>
      <div className="sm:col-span-2">
        <label className="ad-label" htmlFor={`b-msg-${k}`}>Message</label>
        <input id={`b-msg-${k}`} name="message" className="ad-input" defaultValue={banner?.message ?? ""} />
      </div>
      <div>
        <label className="ad-label" htmlFor={`b-link-${k}`}>Link</label>
        <input id={`b-link-${k}`} name="link_url" className="ad-input" defaultValue={banner?.link_url ?? ""} placeholder="/shop/frontal-wigs" />
        <E f="link_url" />
      </div>
      <div>
        <label className="ad-label" htmlFor={`b-label-${k}`}>Button text</label>
        <input id={`b-label-${k}`} name="link_label" className="ad-input" defaultValue={banner?.link_label ?? ""} placeholder="Shop frontals" />
        <E f="link_label" />
      </div>
      <div>
        <label className="ad-label" htmlFor={`b-place-${k}`}>Where it shows</label>
        <select id={`b-place-${k}`} name="placement" className="ad-input" defaultValue={banner?.placement ?? "home_strip"}>
          {Object.entries(PLACEMENTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div>
        <label className="ad-label" htmlFor={`b-sort-${k}`}>Position</label>
        <input id={`b-sort-${k}`} name="sort_order" inputMode="numeric" className="ad-input" defaultValue={banner?.sort_order ?? 0} />
      </div>
      <div>
        <label className="ad-label" htmlFor={`b-start-${k}`}>Starts (Lagos time)</label>
        <input id={`b-start-${k}`} name="starts_at" type="datetime-local" className="ad-input" defaultValue={toLocal.starts} />
      </div>
      <div>
        <label className="ad-label" htmlFor={`b-end-${k}`}>Ends (Lagos time)</label>
        <input id={`b-end-${k}`} name="ends_at" type="datetime-local" className="ad-input" defaultValue={toLocal.ends} />
        <E f="ends_at" />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-14 w-20 rounded-md object-cover" />
        )}
        <MediaPickerButton label={image ? "Change image" : "Add image (optional)"} onPick={(u) => setImage(u)} />
        {image && <button type="button" className="text-sm text-ad-muted underline" onClick={() => setImage("")}>Remove</button>}
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="is_active" defaultChecked={banner?.is_active ?? true} className="size-4 accent-[#8a6a3b]" /> Active</label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <SubmitButton pending={pending}>{banner ? "Save banner" : "Add banner"}</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}

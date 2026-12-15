"use client";

import { useState } from "react";
import { saveCategoryAction } from "@/lib/admin/catalog-actions";
import { slugify } from "@/lib/admin/slug";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";
import { MediaPickerButton } from "./MediaPicker";
import type { Category } from "@/lib/types";

export function CategoryForm({ category }: { category?: Category }) {
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [image, setImage] = useState(category?.image_url ?? "");
  const { state, pending, onSubmit } = useActionForm(saveCategoryAction, {
    onSuccess: (form) => {
      if (category) return;
      form?.reset();
      setName("");
      setSlug("");
      setImage("");
    },
  });
  const k = category?.id ?? "new";
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
      {category && <input type="hidden" name="id" value={category.id} />}
      <input type="hidden" name="image_url" value={image} />
      <div>
        <label className="ad-label" htmlFor={`c-name-${k}`}>Name</label>
        <input id={`c-name-${k}`} name="name" className="ad-input" value={name} onChange={(e) => { setName(e.target.value); if (!category) setSlug(slugify(e.target.value)); }} />
        {fe.name && <p className="mt-1 text-xs text-ad-bad">{fe.name}</p>}
      </div>
      <div>
        <label className="ad-label" htmlFor={`c-slug-${k}`}>URL slug</label>
        <input id={`c-slug-${k}`} name="slug" className="ad-input" value={slug} onChange={(e) => setSlug(e.target.value)} />
        {fe.slug ? <p className="mt-1 text-xs text-ad-bad">{fe.slug}</p> : <p className="mt-1 text-xs text-ad-muted">/shop/{slug || "…"}</p>}
      </div>
      <div className="sm:col-span-2">
        <label className="ad-label" htmlFor={`c-desc-${k}`}>Description</label>
        <textarea id={`c-desc-${k}`} name="description" rows={2} className="ad-input" defaultValue={category?.description ?? ""} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="size-16 rounded-lg object-cover" />
        ) : (
          <div className="grid size-16 place-items-center rounded-lg bg-ad-bg text-xs text-ad-muted">No image</div>
        )}
        <MediaPickerButton label={image ? "Change image" : "Choose image"} onPick={(u) => setImage(u)} />
        {image && <button type="button" className="text-sm text-ad-muted underline" onClick={() => setImage("")}>Remove</button>}
      </div>
      <div>
        <label className="ad-label" htmlFor={`c-sort-${k}`}>Position</label>
        <input id={`c-sort-${k}`} name="sort_order" inputMode="numeric" className="ad-input" defaultValue={category?.sort_order ?? 0} />
        <p className="mt-1 text-xs text-ad-muted">Lower numbers show first.</p>
      </div>
      <label className="flex items-center gap-2 self-center text-sm">
        <input type="checkbox" name="is_active" defaultChecked={category?.is_active ?? true} className="size-4 accent-[#8a6a3b]" /> Show in the shop
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <SubmitButton pending={pending}>{category ? "Save category" : "Add category"}</SubmitButton>
        <ResultMessage state={state} />
      </div>
    </form>
  );
}

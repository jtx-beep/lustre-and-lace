"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { saveProductAction } from "@/lib/admin/products";
import { slugify } from "@/lib/admin/slug";
import { useActionForm } from "./useActionForm";
import { ResultMessage, SubmitButton } from "./FormBits";
import { MediaPickerButton } from "./MediaPicker";
import type { Category } from "@/lib/types";

export interface EditorVariant { id?: string; name: string; length_inches: string; price: string; sale_price: string; stock: string; sku: string; is_active: boolean }
export interface EditorImage { id?: string; url: string; alt: string }
export interface EditorProduct {
  id?: string; name: string; slug: string; category_id: string; short_description: string; description: string;
  price: string; sale_price: string; sale_starts_at: string; sale_ends_at: string; sku: string; stock: string; low_stock_threshold: string;
  hair_type: string; hair_origin: string; texture: string; lace_type: string; density: string; colours: string; tags: string;
  is_featured: boolean; is_bestseller: boolean; is_published: boolean; variants: EditorVariant[]; images: EditorImage[];
}

function move<T>(list: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export function ProductEditor({ initial, categories }: { initial: EditorProduct; categories: Category[] }) {
  const { state, pending, onSubmit } = useActionForm(saveProductAction);
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [variants, setVariants] = useState(initial.variants);
  const [images, setImages] = useState(initial.images);
  const fe = state.fieldErrors ?? {};
  const err = (k: string) => (fe[k] ? <p className="mt-1 text-xs text-ad-bad">{fe[k]}</p> : null);
  const setV = (i: number, patch: Partial<EditorVariant>) => setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const setI = (i: number, patch: Partial<EditorImage>) => setImages((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const hasVariants = variants.length > 0;

  return (
    <form onSubmit={onSubmit} className="grid gap-4 lg:grid-cols-3" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="variants" value={JSON.stringify(variants)} />
      <input type="hidden" name="images" value={JSON.stringify(images)} />

      <div className="space-y-4 lg:col-span-2">
        <section className="ad-card space-y-4 p-4 sm:p-5">
          <div>
            <label htmlFor="p-name" className="ad-label">Name</label>
            <input id="p-name" name="name" required className="ad-input" value={name} onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} />
            {err("name")}
          </div>
          <div>
            <label htmlFor="p-slug" className="ad-label">URL slug</label>
            <div className="flex items-center rounded-lg border border-ad-line bg-white focus-within:ring-2 focus-within:ring-ad-brand/30">
              <span className="pl-3 text-sm text-ad-muted">/product/</span>
              <input id="p-slug" name="slug" className="h-10 min-w-0 flex-1 bg-transparent pr-3 outline-none" value={slug} onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }} />
            </div>
            {err("slug") ?? <p className="mt-1 text-xs text-ad-muted">Changing this breaks links people already shared.</p>}
          </div>
          <div>
            <label htmlFor="p-short" className="ad-label">Short description</label>
            <input id="p-short" name="short_description" className="ad-input" defaultValue={initial.short_description} maxLength={300} />
            <p className="mt-1 text-xs text-ad-muted">Shown under the title on the product page.</p>
          </div>
          <div>
            <label htmlFor="p-desc" className="ad-label">Description</label>
            <textarea id="p-desc" name="description" rows={6} className="ad-input" defaultValue={initial.description} maxLength={5000} />
          </div>
        </section>

        <section className="ad-card p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-medium">Images</h2>
              <p className="text-sm text-ad-muted">The first image is the cover. Describe each image for people using screen readers.</p>
            </div>
            <MediaPickerButton onPick={(url, alt) => setImages((xs) => [...xs, { url, alt: alt || name }])} />
          </div>
          {err("images")}
          {images.length === 0 ? (
            <p className="rounded-lg border border-dashed border-ad-line p-6 text-center text-sm text-ad-muted">No images yet.</p>
          ) : (
            <ul className="space-y-3">
              {images.map((im, i) => (
                <li key={im.id ?? `n${i}`} className="flex gap-3 rounded-lg border border-ad-line p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.url} alt="" className="size-20 shrink-0 rounded-md bg-ad-bg object-cover" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <label className="sr-only" htmlFor={`im-url-${i}`}>Image address</label>
                    <input id={`im-url-${i}`} className="ad-input h-9 text-xs" value={im.url} onChange={(e) => setI(i, { url: e.target.value })} />
                    <label className="sr-only" htmlFor={`im-alt-${i}`}>Image description</label>
                    <input id={`im-alt-${i}`} className="ad-input h-9" placeholder="Describe the image" value={im.alt} onChange={(e) => setI(i, { alt: e.target.value })} />
                    {err(`images.${i}.url`)}
                  </div>
                  <div className="flex flex-col gap-1">
                    <button type="button" className="ad-icon-btn" aria-label="Move image up" onClick={() => setImages((xs) => move(xs, i, -1))} disabled={i === 0}><ArrowUp className="size-4" /></button>
                    <button type="button" className="ad-icon-btn" aria-label="Move image down" onClick={() => setImages((xs) => move(xs, i, 1))} disabled={i === images.length - 1}><ArrowDown className="size-4" /></button>
                    <button type="button" className="ad-icon-btn text-ad-bad" aria-label="Remove image" onClick={() => setImages((xs) => xs.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ad-card p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-medium">Lengths and options</h2>
              <p className="text-sm text-ad-muted">Each option has its own stock. Leave price empty to use the product price.</p>
            </div>
            <button type="button" className="ad-btn ad-btn-outline" onClick={() => setVariants((vs) => [...vs, { name: "", length_inches: "", price: "", sale_price: "", stock: "0", sku: "", is_active: true }])}>
              <Plus className="size-4" /> Add option
            </button>
          </div>
          {err("variants")}
          {variants.length === 0 ? (
            <p className="text-sm text-ad-muted">No options: stock is tracked on the product itself.</p>
          ) : (
            <div className="space-y-3">
              {variants.map((v, i) => (
                <fieldset key={v.id ?? `n${i}`} className="grid grid-cols-2 gap-2 rounded-lg border border-ad-line p-3 sm:grid-cols-[1.4fr_0.8fr_1fr_1fr_0.8fr_auto]">
                  <legend className="sr-only">Option {i + 1}</legend>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="ad-label text-xs" htmlFor={`v-name-${i}`}>Name</label>
                    <input id={`v-name-${i}`} className="ad-input h-9" placeholder='e.g. 22"' value={v.name} onChange={(e) => setV(i, { name: e.target.value, length_inches: e.target.value.match(/^(\d{1,2})/)?.[1] ?? v.length_inches })} />
                  </div>
                  <div>
                    <label className="ad-label text-xs" htmlFor={`v-len-${i}`}>Inches</label>
                    <input id={`v-len-${i}`} inputMode="numeric" className="ad-input h-9" value={v.length_inches} onChange={(e) => setV(i, { length_inches: e.target.value.replace(/\D/g, "") })} />
                  </div>
                  <div>
                    <label className="ad-label text-xs" htmlFor={`v-price-${i}`}>Price ₦</label>
                    <input id={`v-price-${i}`} inputMode="numeric" className="ad-input h-9" placeholder="Product price" value={v.price} onChange={(e) => setV(i, { price: e.target.value.replace(/[^\d.]/g, "") })} />
                  </div>
                  <div>
                    <label className="ad-label text-xs" htmlFor={`v-sale-${i}`}>Sale ₦</label>
                    <input id={`v-sale-${i}`} inputMode="numeric" className="ad-input h-9" value={v.sale_price} onChange={(e) => setV(i, { sale_price: e.target.value.replace(/[^\d.]/g, "") })} />
                  </div>
                  <div>
                    <label className="ad-label text-xs" htmlFor={`v-stock-${i}`}>Stock</label>
                    <input id={`v-stock-${i}`} inputMode="numeric" className="ad-input h-9" value={v.stock} onChange={(e) => setV(i, { stock: e.target.value.replace(/\D/g, "") })} />
                  </div>
                  <div className="flex items-end gap-1">
                    <label className="flex h-9 items-center gap-1.5 text-xs">
                      <input type="checkbox" className="size-4 accent-[#8a6a3b]" checked={v.is_active} onChange={(e) => setV(i, { is_active: e.target.checked })} /> On sale
                    </label>
                    <button type="button" className="ad-icon-btn text-ad-bad" aria-label={`Remove option ${v.name || i + 1}`} onClick={() => setVariants((vs) => vs.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button>
                  </div>
                  {(fe[`variants.${i}.sale_price`] || fe[`variants.${i}.name`] || fe[`variants.${i}.stock`]) && (
                    <p className="col-span-full text-xs text-ad-bad">{fe[`variants.${i}.sale_price`] ?? fe[`variants.${i}.name`] ?? fe[`variants.${i}.stock`]}</p>
                  )}
                </fieldset>
              ))}
            </div>
          )}
        </section>

        <section className="ad-card p-4 sm:p-5">
          <h2 className="mb-3 font-medium">Hair details</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["hair_type", "Hair type", "Raw human hair"],
              ["hair_origin", "Origin", "Vietnamese"],
              ["texture", "Texture", "Body wave"],
              ["lace_type", "Lace", "HD lace 13x4"],
              ["density", "Density", "180%"],
              ["colours", "Colours (comma separated)", "Natural black, 1B"],
            ] as const).map(([k, l, ph]) => (
              <div key={k}>
                <label htmlFor={`p-${k}`} className="ad-label">{l}</label>
                <input id={`p-${k}`} name={k} className="ad-input" placeholder={ph} defaultValue={initial[k]} />
              </div>
            ))}
            <div className="sm:col-span-2">
              <label htmlFor="p-tags" className="ad-label">Tags (comma separated)</label>
              <input id="p-tags" name="tags" className="ad-input" placeholder="glueless, bridal" defaultValue={initial.tags} />
              <p className="mt-1 text-xs text-ad-muted">Tags help search. They aren’t shown to shoppers.</p>
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-4">
        <section className="ad-card space-y-3 p-4 sm:p-5">
          <h2 className="font-medium">Visibility</h2>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="is_published" defaultChecked={initial.is_published} className="mt-0.5 size-4 accent-[#8a6a3b]" /><span><span className="font-medium">Published</span><br /><span className="text-ad-muted">Visible in the shop</span></span></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_featured" defaultChecked={initial.is_featured} className="size-4 accent-[#8a6a3b]" /> Featured on the homepage</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_bestseller" defaultChecked={initial.is_bestseller} className="size-4 accent-[#8a6a3b]" /> Bestseller badge</label>
          <div>
            <label htmlFor="p-cat" className="ad-label">Category</label>
            <select id="p-cat" name="category_id" className="ad-input" defaultValue={initial.category_id}>
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </section>

        <section className="ad-card space-y-3 p-4 sm:p-5">
          <h2 className="font-medium">Pricing</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="p-price" className="ad-label">Price ₦</label>
              <input id="p-price" name="price" inputMode="numeric" className="ad-input" defaultValue={initial.price} />
              {err("price")}
            </div>
            <div>
              <label htmlFor="p-sale" className="ad-label">Sale price ₦</label>
              <input id="p-sale" name="sale_price" inputMode="numeric" className="ad-input" defaultValue={initial.sale_price} />
            </div>
          </div>
          {err("sale_price")}
          <p className="text-xs text-ad-muted">Only real reductions: the sale price must be below the price customers normally pay.</p>
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label htmlFor="p-ss" className="ad-label">Sale starts (Lagos time)</label>
              <input id="p-ss" name="sale_starts_at" type="datetime-local" className="ad-input" defaultValue={initial.sale_starts_at} />
            </div>
            <div>
              <label htmlFor="p-se" className="ad-label">Sale ends (Lagos time)</label>
              <input id="p-se" name="sale_ends_at" type="datetime-local" className="ad-input" defaultValue={initial.sale_ends_at} />
              {err("sale_ends_at") ?? <p className="mt-1 text-xs text-ad-muted">Leave both empty for a sale with no end date.</p>}
            </div>
          </div>
        </section>

        <section className="ad-card space-y-3 p-4 sm:p-5">
          <h2 className="font-medium">Inventory</h2>
          <div>
            <label htmlFor="p-sku" className="ad-label">SKU</label>
            <input id="p-sku" name="sku" className="ad-input" defaultValue={initial.sku} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="p-stock" className="ad-label">Stock</label>
              <input id="p-stock" name="stock" inputMode="numeric" className="ad-input disabled:bg-ad-bg disabled:text-ad-muted" defaultValue={initial.stock} disabled={hasVariants} />
              {hasVariants && <input type="hidden" name="stock" value="0" />}
            </div>
            <div>
              <label htmlFor="p-low" className="ad-label">Low stock at</label>
              <input id="p-low" name="low_stock_threshold" inputMode="numeric" className="ad-input" defaultValue={initial.low_stock_threshold} />
            </div>
          </div>
          {hasVariants && <p className="text-xs text-ad-muted">Stock is set per option above.</p>}
        </section>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-ad-line bg-ad-bg/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
          <SubmitButton pending={pending}>{initial.id ? "Save product" : "Create product"}</SubmitButton>
          <ResultMessage state={state} />
        </div>
      </div>
    </form>
  );
}

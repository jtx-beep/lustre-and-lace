-- Lustre & Lace — transactional order and payment functions.
-- These run with the service role only (from Next.js server code that has already
-- re-priced the cart from the database). They are idempotent so a repeated
-- submit, callback or webhook can never create a second order or apply a payment twice.

-- Create an order and its items atomically. A repeated idempotency key returns the existing order.
create or replace function public.create_order(p_order jsonb, p_items jsonb)
returns public.orders
language plpgsql security definer set search_path = public
as $$
declare
  v_existing public.orders;
  v_order public.orders;
  v_item jsonb;
begin
  select * into v_existing from public.orders where idempotency_key = p_order ->> 'idempotency_key';
  if found then
    return v_existing;
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'ORDER_HAS_NO_ITEMS';
  end if;

  insert into public.orders (
    user_id, idempotency_key, email, phone, full_name, address_line, city, state,
    delivery_instructions, delivery_method, delivery_eta, subtotal, discount_total,
    shipping_fee, total, discount_code, payment_reference, payment_provider, payment_status
  ) values (
    nullif(p_order ->> 'user_id', '')::uuid,
    p_order ->> 'idempotency_key',
    p_order ->> 'email',
    p_order ->> 'phone',
    p_order ->> 'full_name',
    p_order ->> 'address_line',
    p_order ->> 'city',
    p_order ->> 'state',
    nullif(p_order ->> 'delivery_instructions', ''),
    coalesce(p_order ->> 'delivery_method', 'standard'),
    p_order ->> 'delivery_eta',
    (p_order ->> 'subtotal')::numeric,
    coalesce((p_order ->> 'discount_total')::numeric, 0),
    coalesce((p_order ->> 'shipping_fee')::numeric, 0),
    (p_order ->> 'total')::numeric,
    nullif(p_order ->> 'discount_code', ''),
    p_order ->> 'payment_reference',
    coalesce(p_order ->> 'payment_provider', 'paystack'),
    'pending'
  ) returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, image_url, unit_price, quantity, line_total)
    values (
      v_order.id,
      nullif(v_item ->> 'product_id', '')::uuid,
      nullif(v_item ->> 'variant_id', '')::uuid,
      v_item ->> 'product_name',
      nullif(v_item ->> 'variant_name', ''),
      nullif(v_item ->> 'image_url', ''),
      (v_item ->> 'unit_price')::numeric,
      (v_item ->> 'quantity')::int,
      (v_item ->> 'line_total')::numeric
    );
  end loop;

  return v_order;
end $$;

-- Apply a verified successful payment exactly once: record the payment, mark the order paid,
-- decrement stock and count the discount code use.
create or replace function public.mark_order_paid(
  p_reference text,
  p_amount numeric,
  p_channel text default null,
  p_paid_at timestamptz default now(),
  p_raw jsonb default null,
  p_provider text default 'paystack'
)
returns table (order_id uuid, already_processed boolean, stock_shortfall boolean)
language plpgsql security definer set search_path = public
as $$
declare
  v_order public.orders;
  v_item record;
  v_shortfall boolean := false;
begin
  select * into v_order from public.orders o where o.payment_reference = p_reference for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  if v_order.payment_status = 'paid' then
    return query select v_order.id, true, false;
    return;
  end if;

  if p_amount <> v_order.total then
    raise exception 'AMOUNT_MISMATCH: expected %, got %', v_order.total, p_amount;
  end if;

  insert into public.payments (order_id, provider, reference, amount, currency, status, channel, paid_at, raw)
  values (v_order.id, p_provider, p_reference, p_amount, v_order.currency, 'success', p_channel, p_paid_at, p_raw)
  on conflict (reference) do nothing;

  update public.orders
     set payment_status = 'paid', paid_at = p_paid_at
   where id = v_order.id;

  for v_item in select * from public.order_items where order_items.order_id = v_order.id loop
    if v_item.variant_id is not null then
      update public.product_variants set stock = stock - v_item.quantity
       where id = v_item.variant_id and stock >= v_item.quantity;
      if not found then
        v_shortfall := true;
        update public.product_variants set stock = 0 where id = v_item.variant_id;
      end if;
    elsif v_item.product_id is not null then
      update public.products set stock = stock - v_item.quantity
       where id = v_item.product_id and stock >= v_item.quantity;
      if not found then
        v_shortfall := true;
        update public.products set stock = 0 where id = v_item.product_id;
      end if;
    end if;
  end loop;

  if v_order.discount_code is not null then
    update public.discount_codes set used_count = used_count + 1 where code = v_order.discount_code;
  end if;

  if v_shortfall then
    update public.orders
       set admin_notes = trim(both from coalesce(admin_notes, '') || ' Stock ran short when this payment arrived; check availability before shipping.')
     where id = v_order.id;
  end if;

  return query select v_order.id, false, v_shortfall;
end $$;

-- Record a failed or abandoned payment without touching paid orders.
create or replace function public.mark_order_payment_failed(p_reference text, p_status text, p_raw jsonb default null)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update public.orders
     set payment_status = 'failed'
   where payment_reference = p_reference and payment_status in ('unpaid', 'pending');
end $$;

-- Put stock back when an admin cancels a paid order (called explicitly, never automatically twice).
create or replace function public.restock_order(p_order_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_item record;
begin
  if not (public.is_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'Only an administrator can restock orders' using errcode = '42501';
  end if;
  for v_item in select * from public.order_items where order_id = p_order_id loop
    if v_item.variant_id is not null then
      update public.product_variants set stock = stock + v_item.quantity where id = v_item.variant_id;
    elsif v_item.product_id is not null then
      update public.products set stock = stock + v_item.quantity where id = v_item.product_id;
    end if;
  end loop;
end $$;

revoke execute on function public.create_order(jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.mark_order_paid(text, numeric, text, timestamptz, jsonb, text) from public, anon, authenticated;
revoke execute on function public.mark_order_payment_failed(text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.restock_order(uuid) from public, anon;
grant execute on function public.create_order(jsonb, jsonb) to service_role;
grant execute on function public.mark_order_paid(text, numeric, text, timestamptz, jsonb, text) to service_role;
grant execute on function public.mark_order_payment_failed(text, text, jsonb) to service_role;
grant execute on function public.restock_order(uuid) to authenticated, service_role;

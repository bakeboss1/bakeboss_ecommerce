// ============================================
// Supabase Edge Function: verify-payment
// Path: supabase/functions/verify-payment/index.ts
//
// Deploy: supabase functions deploy verify-payment
//
// Required Secrets:
//   RAZORPAY_KEY_SECRET = your_secret
//   RESEND_API_KEY      = re_xxxxx
//   ADMIN_EMAIL         = you@yourdomain.com
//   SENDER_EMAIL        = orders@bakeboss.in (must be verified in Resend)
// ============================================

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ─── HMAC-SHA256 verification using Web Crypto API ───
async function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const payload = `${orderId}|${paymentId}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  const hex = Array.from(new Uint8Array(signed))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  return hex === signature;
}

// ─── Send email via Resend ───
async function sendEmail(to: string, subject: string, html: string) {
  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
  const SENDER_EMAIL = Deno.env.get('SENDER_EMAIL') || 'orders@bakeboss.in';

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({ from: SENDER_EMAIL, to, subject, html }),
  });
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      customer,
      total_amount,
      cart_items,
    } = body;

    // ── 1. Verify Razorpay Signature ──
    const secret = Deno.env.get('RAZORPAY_KEY_SECRET')!;
    const isValid = await verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      secret
    );

    if (!isValid) {
      console.error('Invalid Razorpay signature!');
      return new Response(
        JSON.stringify({ error: 'Invalid payment signature. Possible fraud attempt.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ── 2. Save order to Supabase ──
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')! // Use service role for server-side inserts
    );

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        customer_name:    customer.name,
        phone:            customer.phone,
        email:            customer.email,
        address:          customer.address,
        total_amount:     total_amount,
        payment_status:   'paid',
        razorpay_order_id,
        razorpay_payment_id,
      })
      .select()
      .single();

    if (orderError) {
      console.error('Order insert error:', orderError);
      return new Response(
        JSON.stringify({ error: 'Failed to save order' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ── 3. Save order items ──
    const orderItemsPayload = cart_items.map((item: any) => ({
      order_id:   order.id,
      product_id: item.product_id,
      quantity:   item.quantity,
      price:      item.price,
    }));

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(orderItemsPayload);

    if (itemsError) {
      console.error('Order items insert error:', itemsError);
      // Don't fail the whole request; order is saved
    }

    // ── 4. Send confirmation email to customer ──
    const itemRows = cart_items
      .map((i: any) => `<tr>
        <td style="padding:8px 0; border-bottom:1px solid #f0e6d3;">${i.product_id}</td>
        <td style="padding:8px 0; border-bottom:1px solid #f0e6d3; text-align:center;">${i.quantity}</td>
        <td style="padding:8px 0; border-bottom:1px solid #f0e6d3; text-align:right;">₹${(i.price * i.quantity).toLocaleString('en-IN')}</td>
      </tr>`)
      .join('');

    const customerEmailHtml = `
      <div style="font-family:'Georgia',serif; max-width:560px; margin:0 auto; background:#FDF6EC; padding:40px 32px; border-radius:16px;">
        <h1 style="color:#3B1F0E; font-size:28px; margin-bottom:4px;">🎂 Bake Boss</h1>
        <p style="color:#C9A84C; font-size:12px; letter-spacing:2px; text-transform:uppercase;">Crafting Sweet Perfection</p>
        <hr style="border:none; border-top:1px solid #F5E8D3; margin:20px 0;" />
        <h2 style="color:#3B1F0E;">Your order is confirmed! 🎉</h2>
        <p style="color:#6B3F2A;">Hi ${customer.name},</p>
        <p style="color:#6B3F2A; line-height:1.7;">
          Thank you for your order! We're already prepping your sweet treats. 
          Your order will be delivered within 4–6 hours.
        </p>
        <div style="background:#fff; border-radius:12px; padding:20px; margin:24px 0;">
          <table style="width:100%; border-collapse:collapse;">
            <thead>
              <tr>
                <th style="text-align:left; color:#3B1F0E; padding-bottom:8px; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Item</th>
                <th style="text-align:center; color:#3B1F0E; padding-bottom:8px; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Qty</th>
                <th style="text-align:right; color:#3B1F0E; padding-bottom:8px; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Price</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
            <tfoot>
              <tr>
                <td colspan="2" style="padding-top:12px; font-weight:bold; color:#3B1F0E; font-size:15px;">Total</td>
                <td style="padding-top:12px; font-weight:bold; color:#3B1F0E; font-size:18px; text-align:right;">₹${total_amount.toLocaleString('en-IN')}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p style="color:#A0704F; font-size:13px;">Order ID: <strong>${order.id}</strong></p>
        <p style="color:#A0704F; font-size:13px;">Payment ID: <strong>${razorpay_payment_id}</strong></p>
        <hr style="border:none; border-top:1px solid #F5E8D3; margin:24px 0;" />
        <p style="color:#A0704F; font-size:12px; text-align:center;">
          Questions? Reach us at hello@bakeboss.in or WhatsApp us.<br>
          © 2024 Bake Boss
        </p>
      </div>
    `;

    await sendEmail(customer.email, '🎂 Order Confirmed — Bake Boss', customerEmailHtml);

    // ── 5. Send notification to admin ──
    const adminEmail = Deno.env.get('ADMIN_EMAIL')!;
    const adminEmailHtml = `
      <div style="font-family:Arial,sans-serif; max-width:560px; margin:0 auto;">
        <h2>🆕 New Order Received — Bake Boss</h2>
        <table style="width:100%; border-collapse:collapse; margin-top:16px;">
          <tr><td style="padding:8px; background:#f9f9f9; font-weight:bold;">Order ID</td><td style="padding:8px;">${order.id}</td></tr>
          <tr><td style="padding:8px; background:#f9f9f9; font-weight:bold;">Customer</td><td style="padding:8px;">${customer.name}</td></tr>
          <tr><td style="padding:8px; background:#f9f9f9; font-weight:bold;">Phone</td><td style="padding:8px;">${customer.phone}</td></tr>
          <tr><td style="padding:8px; background:#f9f9f9; font-weight:bold;">Email</td><td style="padding:8px;">${customer.email}</td></tr>
          <tr><td style="padding:8px; background:#f9f9f9; font-weight:bold;">Address</td><td style="padding:8px;">${customer.address}</td></tr>
          <tr><td style="padding:8px; background:#f9f9f9; font-weight:bold;">Total</td><td style="padding:8px; font-size:20px; font-weight:bold; color:#3B1F0E;">₹${total_amount.toLocaleString('en-IN')}</td></tr>
          <tr><td style="padding:8px; background:#f9f9f9; font-weight:bold;">Payment ID</td><td style="padding:8px;">${razorpay_payment_id}</td></tr>
        </table>
        <p style="margin-top:20px; color:#666;">Items: ${cart_items.length} product(s)</p>
      </div>
    `;

    await sendEmail(adminEmail, `🧁 New Order #${order.id} — ₹${total_amount}`, adminEmailHtml);

    // ── 6. Return success ──
    return new Response(
      JSON.stringify({ success: true, order_id: order.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('verify-payment error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

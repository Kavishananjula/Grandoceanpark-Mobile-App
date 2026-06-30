/** Thermal-style POS receipt HTML (80mm print). Used by GET /admin/orders/:id/receipt */

function esc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function num(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
}

function formatIntLK(n: number): string {
  return new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 }).format(
    Math.round(n),
  );
}

function formatMoneyLK(n: unknown): string {
  const v = num(n);
  return `LKR ${v.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function orderTypeLabel(t: string): string {
  const map: Record<string, string> = {
    pos_dine_in: 'DINE-IN',
    dine_in: 'DINE-IN',
    takeaway: 'TAKEAWAY',
    delivery: 'DELIVERY',
  };
  return map[t] || t.replace(/_/g, ' ').toUpperCase();
}

function paymentMethodLabel(m: string): string {
  const x = (m || 'cash').toLowerCase();
  if (x === 'cash') return 'CASH';
  if (x === 'card') return 'CARD';
  if (x.includes('online')) return 'ONLINE';
  return m.replace(/_/g, ' ').toUpperCase();
}

const POS_RECEIPT_STYLES = `*{margin:0;padding:0;box-sizing:border-box}
body{
  font-family:'Courier New','Consolas',monospace;background:#e2e8f0;padding:30px 10px;color:#000;
}
.preview-controls{max-width:420px;margin:0 auto 18px;display:flex;gap:8px;justify-content:center}
.preview-controls button{border:0;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer;color:#fff}
.btn-print-bill{background:#4f46e5}.btn-back{background:#334155}
.receipt{width:320px;margin:0 auto;background:#fff;padding:20px 18px;position:relative;box-shadow:0 10px 40px rgba(0,0,0,.15)}
.receipt::after{content:'';position:absolute;left:0;right:0;bottom:-10px;height:10px;background:linear-gradient(135deg,#fff 33%,transparent 33%) 0 0/15px 15px,linear-gradient(225deg,#fff 33%,transparent 33%) 0 0/15px 15px}
.receipt::before{content:'';position:absolute;left:0;right:0;top:-10px;height:10px;background:linear-gradient(225deg,#fff 33%,transparent 33%) 0 100%/15px 15px,linear-gradient(315deg,#fff 33%,transparent 33%) 0 100%/15px 15px}
.center{text-align:center}.bold{font-weight:700}.text-xs{font-size:10px;line-height:1.4}.text-sm{font-size:11px;line-height:1.4}.text-md{font-size:12px;line-height:1.4}.text-xl{font-size:18px;line-height:1.3}
.dashed{border-top:1px dashed #000;margin:8px 0}.double-line{border-top:1px solid #000;border-bottom:1px solid #000;height:3px;margin:8px 0}
.row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}.receipt-type{text-align:center;font-weight:700;font-size:13px;letter-spacing:3px;padding:4px 0;border-top:2px solid #000;border-bottom:2px solid #000;margin:6px 0}
.item-name{flex:1;font-weight:700}.qty{width:30px;text-align:center}.amount{width:74px;text-align:right;font-weight:700}.muted{color:#555}.note{color:#444;padding-left:8px;font-style:italic}
@media print{
  body{background:#fff;padding:0;margin:0}
  .preview-controls{display:none!important}
  .receipt{box-shadow:none;width:80mm;padding:5mm}.receipt::before,.receipt::after{display:none}
  @page{size:80mm auto;margin:0}
}`;

export type PosReceiptOrder = {
  orderNumber: string;
  orderType: string;
  orderSource?: string;
  status: string;
  createdAt: Date;
  tableNumber: number | null;
  subtotal: unknown;
  serviceCharge: unknown;
  deliveryFee: unknown;
  discountAmount: unknown;
  totalAmount: unknown;
  paymentMethod: string;
  paymentStatus: string;
  promoCode?: string | null;
  customerNote?: string | null;
  items: Array<{
    dishName: string;
    dishEmoji?: string | null;
    portionType: string;
    quantity: number;
    unitPrice: unknown;
    addonsTotal: unknown;
    lineTotal: unknown;
    addons?: Array<{ addonName: string }>;
    specialInstructions?: string | null;
  }>;
  customer?: { name: string | null; phone?: string | null } | null;
  restaurant?: {
    name: string;
    address: string;
    phone: string;
    email?: string | null;
    description?: string | null;
    slug: string;
  } | null;
  placedByAdmin?: { name: string } | null;
  session?: { paxCount: number } | null;
};

export function buildPosReceiptHtml(
  order: PosReceiptOrder,
  opts?: { cashTender?: number; cashChange?: number },
): string {
  const r = order.restaurant;
  const brand = r?.name?.trim() || 'Restaurant';
  const created = new Date(order.createdAt);
  const dateStr = created.toLocaleDateString('en-GB');
  const timeStr = created.toLocaleTimeString('en-LK', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const sub = num(order.subtotal);
  const svc = num(order.serviceCharge);
  const del = num(order.deliveryFee);
  const disc = num(order.discountAmount);
  const svcPct =
    sub > 0 && svc > 0 ? Math.round((100 * svc) / sub) : null;
  const discPct =
    sub > 0 && disc > 0 ? Math.round((100 * disc) / sub) : null;

  const totalQty = order.items.reduce((s, it) => s + (it.quantity || 0), 0);
  const customerName =
    order.customer?.name?.trim() ||
    (order.orderSource === 'pos' ? 'Walk-in Guest' : 'Guest');

  const cashier = order.placedByAdmin?.name?.trim() || 'Main Admin';
  const typeLabel = `${orderTypeLabel(order.orderType)} RECEIPT`;

  const isCash = (order.paymentMethod || '').toLowerCase() === 'cash';
  const tenderAmt = opts?.cashTender;
  const showCashLines =
    isCash && tenderAmt != null && Number.isFinite(tenderAmt) && tenderAmt >= 0;
  const totalNum = num(order.totalAmount);
  const changeAmt =
    opts?.cashChange != null && Number.isFinite(opts.cashChange)
      ? opts.cashChange
      : showCashLines
        ? Math.max(0, Math.round((tenderAmt! - totalNum) * 100) / 100)
        : 0;

  const itemsHtml = order.items
    .map((it, i) => {
      const qty = Math.max(1, it.quantity || 1);
      const line = num(it.lineTotal);
      const up = num(it.unitPrice);
      const ad = num(it.addonsTotal);
      const ratePerUnit = up + ad / qty;
      const portion =
        it.portionType && it.portionType !== 'full'
          ? ` (${it.portionType})`
          : '';
      const addonsLine =
        it.addons && it.addons.length > 0
          ? it.addons.map((a) => a.addonName).join(', ')
          : '';
      const subLine =
        [addonsLine, it.specialInstructions?.trim()]
          .filter(Boolean)
          .join(' · ') || '';
      return `<div style="margin-bottom:6px;">
        <div class="row">
          <span class="item-name">${esc(it.dishName)}${esc(portion)}</span>
          <span class="qty">${qty}</span>
          <span class="amount">${formatIntLK(line)}.00</span>
        </div>
        <div class="text-xs muted">@ LKR ${formatIntLK(ratePerUnit)}.00 each</div>
        ${subLine ? `<div class="text-xs note">↳ ${esc(subLine)}</div>` : ''}
      </div>`;
    })
    .join('');

  const discountRow =
    disc > 0
      ? `<div class="row" style="margin-bottom:2px;">
        <span>Discount${discPct != null ? ` (${discPct}%)` : ''}${order.promoCode ? ` (${esc(order.promoCode)})` : ''}:</span>
        <span>- ${formatMoneyLK(disc)}</span>
      </div>`
      : '';

  const deliveryRow =
    del > 0
      ? `<div class="row" style="margin-bottom:2px;">
        <span>Delivery Fee:</span>
        <span>${formatMoneyLK(del)}</span>
      </div>`
      : '';

  const serviceRow =
    svc > 0
      ? `<div class="row" style="margin-bottom:2px;">
        <span>Service Charge${svcPct != null ? ` (${svcPct}%)` : ''}:</span>
        <span>${formatMoneyLK(svc)}</span>
      </div>`
      : '';

  const isDineIn = order.orderType === 'dine_in' || order.orderType === 'pos_dine_in';
  const isDelivery = order.orderType === 'delivery';
  const modeRows = [
    isDineIn && order.tableNumber != null
      ? `<div class="row"><span>Table:</span><span class="bold">${esc(String(order.tableNumber))}</span></div>`
      : '',
    isDineIn && order.session?.paxCount
      ? `<div class="row"><span>Covers:</span><span>${order.session.paxCount}</span></div>`
      : '',
    isDelivery && order.customer?.phone
      ? `<div class="row"><span>Phone:</span><span>${esc(order.customer.phone)}</span></div>`
      : '',
  ].filter(Boolean).join('');

  return `<!DOCTYPE html>
<html lang="si">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(brand)} – POS Receipt</title>
<link href="https://fonts.googleapis.com/css2?family=Libre+Barcode+39+Text&display=swap" rel="stylesheet">
<style>${POS_RECEIPT_STYLES}</style>
</head>
<body>

<div class="preview-controls">
  <button type="button" class="btn-print-bill" onclick="window.print()">Print Receipt</button>
  <button type="button" class="btn-back" onclick="window.history.back()">← Back</button>
</div>

<div class="receipt" id="receipt">
    <div class="center">
      <div class="text-xl bold">${esc(brand.replace(/restaurant/i, '').trim() || brand)}</div>
      <div class="text-md bold">RESTAURANT</div>
      ${r?.phone ? `<div class="text-xs" style="margin-top:6px;">Phone: ${esc(r.phone)}</div>` : ''}
      ${r?.address ? `<div class="text-xs">${esc(r.address)}</div>` : ''}
    </div>

    <div class="receipt-type">${esc(typeLabel)}</div>

    <div class="text-sm" style="margin-top:10px;">
      <div class="row"><span>Receipt No:</span><span class="bold">#${esc(order.orderNumber.slice(-6).toUpperCase())}</span></div>
      <div class="row"><span>Order ID:</span><span class="bold">${esc(order.orderNumber)}</span></div>
      <div class="row"><span>Date:</span><span>${esc(dateStr)}</span></div>
      <div class="row"><span>Time:</span><span>${esc(timeStr)}</span></div>
      <div class="row"><span>Cashier:</span><span>${esc(cashier)}</span></div>
      <div class="row"><span>Customer:</span><span>${esc(customerName)}</span></div>
      ${modeRows}
    </div>

    <div class="dashed"></div>

    <div class="row bold text-sm" style="margin-bottom:4px;">
      <span style="flex:1;">ITEM</span>
      <span style="width:30px;text-align:center;">QTY</span>
      <span style="width:74px;text-align:right;">AMOUNT</span>
    </div>
    <div class="dashed" style="margin:4px 0;"></div>

    <div class="text-sm">
      ${itemsHtml || '<div class="text-sm">No items</div>'}
    </div>

    <div class="dashed"></div>

    <div class="text-sm">
      <div class="row" style="margin-bottom:2px;">
        <span>Items Count:</span>
        <span>${totalQty} item${totalQty === 1 ? '' : 's'}</span>
      </div>
      <div class="row" style="margin-bottom:2px;">
        <span>Subtotal:</span>
        <span>${formatMoneyLK(order.subtotal)}</span>
      </div>
      ${serviceRow}
      ${deliveryRow}
      ${discountRow}
    </div>

    <div class="double-line"></div>

    <div class="row bold" style="font-size:18px;padding:4px 0;">
      <span>TOTAL</span>
      <span>${formatMoneyLK(order.totalAmount)}</span>
    </div>

    <div class="double-line"></div>

    <div class="text-sm" style="margin-top:8px;">
      <div class="row bold" style="margin-bottom:4px;">
        <span>PAYMENT METHOD:</span>
        <span>${esc(paymentMethodLabel(order.paymentMethod))}</span>
      </div>
      ${order.paymentStatus ? `<div class="row"><span>Status:</span><span>${esc(order.paymentStatus.toUpperCase())}</span></div>` : ''}
      ${
        showCashLines
          ? `<div class="row">
        <span>Cash Received:</span>
        <span>${formatMoneyLK(tenderAmt)}</span>
      </div>
      <div class="row bold">
        <span>Change:</span>
        <span>${formatMoneyLK(changeAmt)}</span>
      </div>`
          : ''
      }
    </div>

    <div class="dashed"></div>

    <div class="center text-sm" style="margin-top:10px;">
      <div class="bold">Thank You for Dining With Us!</div>
      <div class="text-xs muted">Powered by IsuruEats POS</div>
    </div>

</div>

</body>
</html>`;
}

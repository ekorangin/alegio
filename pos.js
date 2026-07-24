import { liveSignal, createEffect, telemetry, setOnlineStatus } from './alegio.js';

// Default Inventory Catalog Products
const defaultProducts = [
  { id: 'p1', name: 'Single Origin Espresso', category: 'coffee', price: 3.50, stock: 45, icon: '☕' },
  { id: 'p2', name: 'Iced Caramel Macchiato', category: 'coffee', price: 4.80, stock: 30, icon: '🧋' },
  { id: 'p3', name: 'Matcha Oat Latte', category: 'coffee', price: 5.20, stock: 18, icon: '🍵' },
  { id: 'p4', name: 'Butter Croissant', category: 'food', price: 3.80, stock: 12, icon: '🥐' },
  { id: 'p5', name: 'Smoked Beef Sandwich', category: 'food', price: 6.50, stock: 8, icon: '🥪' },
  { id: 'p6', name: 'Alegio Tumbler Limited', category: 'merch', price: 15.00, stock: 5, icon: '🥤' }
];

// LiveSignals
const [products, setProducts] = liveSignal('pos_products_state', defaultProducts);
const [cart, setCart] = liveSignal('pos_cart_state', []);
const [activeCategory, setCategory] = liveSignal('pos_cat_state', 'all');

document.addEventListener('DOMContentLoaded', () => {
  const gridEl = document.getElementById('product-grid');
  const cartListEl = document.getElementById('cart-items-list');
  const cartCountEl = document.getElementById('cart-item-count');

  const subtotalEl = document.getElementById('subtotal-val');
  const taxEl = document.getElementById('tax-val');
  const totalEl = document.getElementById('total-val');
  const checkoutBtn = document.getElementById('checkout-btn');

  const modal = document.getElementById('receipt-modal');
  const receiptBody = document.getElementById('receipt-body');
  const closeReceiptBtn = document.getElementById('close-receipt');

  const toggleNetBtn = document.getElementById('toggle-pos-net');
  const posStatus = document.getElementById('pos-status');

  // Category Tabs Filter
  document.querySelectorAll('.cat-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      setCategory(tab.dataset.cat);
    });
  });

  // Render Product Catalog via fine-grained signals
  createEffect(() => {
    const list = products();
    const cat = activeCategory();
    const filtered = cat === 'all' ? list : list.filter(p => p.category === cat);

    gridEl.innerHTML = '';
    filtered.forEach(item => {
      const card = document.createElement('div');
      card.className = 'product-card';
      
      const isLowStock = item.stock <= 10;

      card.innerHTML = `
        <div class="product-img">${item.icon}</div>
        <div>
          <div class="product-name">${escapeHtml(item.name)}</div>
          <div class="product-stock ${isLowStock ? 'low' : ''}">Stock: ${item.stock} items</div>
        </div>
        <div class="product-footer">
          <div class="product-price">$ ${item.price.toFixed(2)}</div>
          <button class="btn btn-sm btn-primary add-to-cart-btn" ${item.stock === 0 ? 'disabled' : ''}>+ Cart</button>
        </div>
      `;

      card.addEventListener('click', () => addToCart(item));
      gridEl.appendChild(card);
    });
  });

  // Render Shopping Cart & Calculate Totals
  createEffect(() => {
    const cartItems = cart();
    cartListEl.innerHTML = '';

    let subtotal = 0;
    let totalQty = 0;

    if (cartItems.length === 0) {
      cartListEl.innerHTML = `<div style="text-align:center; padding:3rem; color:var(--text-muted); font-size:0.85rem;">Cart is empty</div>`;
      checkoutBtn.disabled = true;
    } else {
      checkoutBtn.disabled = false;
      cartItems.forEach(cartItem => {
        const itemTotal = cartItem.price * cartItem.qty;
        subtotal += itemTotal;
        totalQty += cartItem.qty;

        const row = document.createElement('div');
        row.className = 'cart-item';
        row.innerHTML = `
          <div class="cart-item-info">
            <span class="cart-item-name">${escapeHtml(cartItem.name)}</span>
            <span class="cart-item-price">$ ${cartItem.price.toFixed(2)} x ${cartItem.qty}</span>
          </div>
          <div class="cart-item-controls">
            <button class="qty-btn dec-qty">-</button>
            <span class="qty-val">${cartItem.qty}</span>
            <button class="qty-btn inc-qty">+</button>
          </div>
        `;

        row.querySelector('.dec-qty').addEventListener('click', (e) => { e.stopPropagation(); updateCartQty(cartItem.id, -1); });
        row.querySelector('.inc-qty').addEventListener('click', (e) => { e.stopPropagation(); updateCartQty(cartItem.id, 1); });

        cartListEl.appendChild(row);
      });
    }

    const tax = subtotal * 0.1;
    const grandTotal = subtotal + tax;

    cartCountEl.textContent = `${totalQty} items`;
    subtotalEl.textContent = `$ ${subtotal.toFixed(2)}`;
    taxEl.textContent = `$ ${tax.toFixed(2)}`;
    totalEl.textContent = `$ ${grandTotal.toFixed(2)}`;
  });

  function addToCart(product) {
    if (product.stock === 0) return;

    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, { id: product.id, name: product.name, price: product.price, qty: 1 }];
    });
  }

  function updateCartQty(id, delta) {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === id) {
          const newQty = item.qty + delta;
          return newQty > 0 ? { ...item, qty: newQty } : null;
        }
        return item;
      }).filter(Boolean);
    });
  }

  // Checkout Handler (Deducts Stock & Generates Receipt)
  checkoutBtn.addEventListener('click', () => {
    const currentCart = cart();
    if (currentCart.length === 0) return;

    // Deduct stock in products liveSignal
    setProducts(prev => {
      return prev.map(prod => {
        const cartItem = currentCart.find(c => c.id === prod.id);
        if (cartItem) {
          return { ...prod, stock: Math.max(prod.stock - cartItem.qty, 0) };
        }
        return prod;
      });
    });

    // Generate Receipt HTML
    const subtotal = currentCart.reduce((acc, item) => acc + (item.price * item.qty), 0);
    const tax = subtotal * 0.1;
    const total = subtotal + tax;
    const orderNo = 'INV-' + Math.floor(100000 + Math.random() * 900000);

    receiptBody.innerHTML = `
      <div><strong>TRANSACTION NO:</strong> ${orderNo}</div>
      <div><strong>DATE:</strong> ${new Date().toLocaleString('en-US')}</div>
      <hr style="margin:0.5rem 0; border:0; border-top:1px dashed #444;">
      ${currentCart.map(c => `
        <div style="display:flex; justify-content:space-between;">
          <span>${c.name} x${c.qty}</span>
          <span>$ ${(c.price * c.qty).toFixed(2)}</span>
        </div>
      `).join('')}
      <hr style="margin:0.5rem 0; border:0; border-top:1px dashed #444;">
      <div style="display:flex; justify-content:space-between;">
        <span>Subtotal</span>
        <span>$ ${subtotal.toFixed(2)}</span>
      </div>
      <div style="display:flex; justify-content:space-between;">
        <span>Tax (10%)</span>
        <span>$ ${tax.toFixed(2)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; font-weight:bold; color:#a7f3d0; margin-top:0.3rem;">
        <span>TOTAL</span>
        <span>$ ${total.toFixed(2)}</span>
      </div>
    `;

    // Clear cart & open receipt modal
    setCart([]);
    modal.classList.add('active');
    telemetry.log('POS_CHECKOUT', `Processed transaction ${orderNo} for $ ${total.toFixed(2)}`);
  });

  closeReceiptBtn.addEventListener('click', () => {
    modal.classList.remove('active');
  });

  // Offline Mode Switcher
  let isOffline = false;
  toggleNetBtn.addEventListener('click', () => {
    isOffline = !isOffline;
    setOnlineStatus(!isOffline);

    if (isOffline) {
      posStatus.textContent = 'Offline Mode (Local Outbox Active)';
      posStatus.className = 'status-badge status-offline';
      toggleNetBtn.textContent = '🌐 Simulate Online Mode';
    } else {
      posStatus.textContent = 'Online (Real-Time Sync Active)';
      posStatus.className = 'status-badge status-online';
      toggleNetBtn.textContent = '🌐 Simulate Offline Mode';
    }
  });
});

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[m]);
}

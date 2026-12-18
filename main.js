$(document).ready(function () {
  // ==============================
  // 1. Catálogo base de coleccionables
  // ==============================
  const CATALOG_ITEMS = [
    {
      id: 'col-1',
      name: 'Charizard Base Set Holo (PSA 9)',
      price: 8950,
      category: 'Cartas TCG',
      rarity: 'Graded (PSA/BGS)',
      icon: '🔥'
    },
    {
      id: 'col-2',
      name: 'Goku SSJ4 S.H.Figuarts Tamashii',
      price: 1650,
      category: 'Figuras & Estatuas',
      rarity: 'Mint / Sellado',
      icon: '🐉'
    },
    {
      id: 'col-3',
      name: 'Game Boy Color Edición Pikachu',
      price: 4200,
      category: 'Retro Gaming',
      rarity: 'Edición Limitada',
      icon: '🕹️'
    },
    {
      id: 'col-4',
      name: 'Funko Pop Spider-Man #03 Vaulted',
      price: 2150,
      category: 'Funko & Art Toys',
      rarity: 'Primera Edición',
      icon: '🕷️'
    },
    {
      id: 'col-5',
      name: 'Black Lotus Proxy Metal Gold',
      price: 980,
      category: 'Cartas TCG',
      rarity: 'Edición Limitada',
      icon: '🪷'
    },
    {
      id: 'col-6',
      name: 'Eva-01 Metal Build Evangelion',
      price: 5490,
      category: 'Figuras & Estatuas',
      rarity: 'Edición Limitada',
      icon: '🤖'
    }
  ];

  const COUPONS = {
    VAULT10: { rate: 0.1, label: '10% Collector' },
    COLLECT20: { rate: 0.2, label: '20% VIP Vault' }
  };

  const STORAGE_KEY = 'vaultcollect_cart_v1';

  // Estado de la aplicación
  let cart = loadCart();
  let activeCoupon = null;
  let activeCategoryFilter = 'all';

  // ==============================
  // 2. Utilidades
  // ==============================
  const currencyFormatter = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN'
  });

  function formatMoney(value) {
    return currencyFormatter.format(Number(value) || 0);
  }

  function escapeHtml(text) {
    return $('<div>').text(text).html();
  }

  function saveCart() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  // Toast estilizado con SweetAlert2
  const Toast = Swal.mixin({
    toast: true,
    position: 'bottom-end',
    showConfirmButton: false,
    timer: 2300,
    timerProgressBar: true,
    background: '#161c2e',
    color: '#f3f6fc'
  });

  // ==============================
  // 3. Inicializar Select2
  // ==============================
  $('#itemCategory, #itemRarity').select2({
    width: '100%'
  });

  $('#shippingMethod').select2({
    width: '100%',
    minimumResultsForSearch: Infinity
  });

  // Poblar el Select2 buscador rápido del catálogo
  const $quickCatalog = $('#quickCatalogSelect');
  CATALOG_ITEMS.forEach((item) => {
    const label = `${item.icon} ${item.name} — ${formatMoney(item.price)}`;
    $quickCatalog.append(new Option(label, item.id, false, false));
  });

  $quickCatalog.select2({
    width: '100%',
    placeholder: 'Buscar pieza rápida y agregar...',
    allowClear: true
  });

  $quickCatalog.on('select2:select', function (e) {
    const selectedId = e.params.data.id;
    const found = CATALOG_ITEMS.find((p) => p.id === selectedId);
    if (found) {
      addItemToCart({
        name: found.name,
        price: found.price,
        category: found.category,
        rarity: found.rarity,
        qty: 1
      });
      $quickCatalog.val(null).trigger('change');
    }
  });

  // ==============================
  // 4. Lógica de Formulario Personalizado
  // ==============================
  function updateFormPreview() {
    const price = parseFloat($('#itemPrice').val()) || 0;
    const qty = parseInt($('#itemQty').val(), 10) || 0;
    $('#formPreviewSubtotal').text(formatMoney(Math.max(0, price * qty)));
  }

  $('#itemPrice, #itemQty').on('input change', updateFormPreview);

  $('#formQtyMinus').on('click', function () {
    const current = parseInt($('#itemQty').val(), 10) || 1;
    $('#itemQty').val(Math.max(1, current - 1)).trigger('change');
  });

  $('#formQtyPlus').on('click', function () {
    const current = parseInt($('#itemQty').val(), 10) || 1;
    $('#itemQty').val(Math.min(99, current + 1)).trigger('change');
  });

  $('#customItemForm').on('submit', function (e) {
    e.preventDefault();

    const name = $.trim($('#itemName').val());
    const price = parseFloat($('#itemPrice').val());
    const qty = parseInt($('#itemQty').val(), 10);
    const category = $('#itemCategory').val();
    const rarity = $('#itemRarity').val();

    if (!name) {
      Swal.fire({
        icon: 'warning',
        title: 'Falta el nombre',
        text: 'Ingresa el nombre del artículo o pieza de colección.',
        background: '#161c2e',
        color: '#f3f6fc',
        confirmButtonColor: '#f59e0b'
      });
      $('#itemName').focus();
      return;
    }

    if (isNaN(price) || price <= 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Precio inválido',
        text: 'Ingresa un precio unitario mayor a $0.00.',
        background: '#161c2e',
        color: '#f3f6fc',
        confirmButtonColor: '#f59e0b'
      });
      $('#itemPrice').focus();
      return;
    }

    if (isNaN(qty) || qty < 1) {
      $('#itemQty').val(1);
    }

    addItemToCart({
      name,
      price,
      category,
      rarity,
      qty: Math.max(1, qty || 1)
    });

    // Limpiar campos principales manteniendo selects listos
    $('#itemName').val('').focus();
    $('#itemPrice').val('');
    $('#itemQty').val(1);
    updateFormPreview();
  });

  // ==============================
  // 5. Renderizado de Catálogo
  // ==============================
  function renderCatalog() {
    const $grid = $('#catalogGrid');
    $grid.empty();

    const items =
      activeCategoryFilter === 'all'
        ? CATALOG_ITEMS
        : CATALOG_ITEMS.filter((i) => i.category === activeCategoryFilter);

    items.forEach((item) => {
      const cardHtml = `
        <article class="product-card">
          <div>
            <div class="product-top">
              <div class="product-art">${item.icon}</div>
              <span class="rarity-tag">${escapeHtml(item.rarity)}</span>
            </div>
            <div class="product-meta" style="margin-top: 0.75rem;">${escapeHtml(item.category)}</div>
            <h3 class="product-title">${escapeHtml(item.name)}</h3>
          </div>
          <div class="product-bottom">
            <span class="product-price">${formatMoney(item.price)}</span>
            <button type="button" class="btn-add-mini js-add-catalog" data-id="${item.id}">
              <i class="fa-solid fa-plus"></i> Agregar
            </button>
          </div>
        </article>
      `;
      $grid.append(cardHtml);
    });
  }

  $('#categoryFilters').on('click', '.filter-pill', function () {
    $('#categoryFilters .filter-pill').removeClass('active');
    $(this).addClass('active');
    activeCategoryFilter = $(this).data('category');
    renderCatalog();
  });

  $('#catalogGrid').on('click', '.js-add-catalog', function () {
    const id = $(this).data('id');
    const item = CATALOG_ITEMS.find((p) => p.id === id);
    if (!item) return;

    addItemToCart({
      name: item.name,
      price: item.price,
      category: item.category,
      rarity: item.rarity,
      qty: 1
    });
  });

  // ==============================
  // 6. Operaciones del Carrito
  // ==============================
  function addItemToCart(newItem) {
    const existing = cart.find(
      (item) =>
        item.name.toLowerCase() === newItem.name.toLowerCase() &&
        Number(item.price) === Number(newItem.price) &&
        item.category === newItem.category &&
        item.rarity === newItem.rarity
    );

    if (existing) {
      existing.qty += newItem.qty;
    } else {
      cart.push({
        uid: 'item-' + Date.now() + '-' + Math.random().toString(16).slice(2, 7),
        name: newItem.name,
        price: Number(newItem.price),
        category: newItem.category,
        rarity: newItem.rarity,
        qty: newItem.qty
      });
    }

    saveCart();
    renderCart();

    Toast.fire({
      icon: 'success',
      title: `Agregado: ${newItem.name} (x${newItem.qty})`
    });
  }

  function updateItemQty(uid, delta) {
    const item = cart.find((i) => i.uid === uid);
    if (!item) return;

    item.qty += delta;
    if (item.qty <= 0) {
      cart = cart.filter((i) => i.uid !== uid);
      Toast.fire({ icon: 'info', title: 'Artículo eliminado del carrito' });
    }

    saveCart();
    renderCart();
  }

  function removeItem(uid) {
    cart = cart.filter((i) => i.uid !== uid);
    saveCart();
    renderCart();
    Toast.fire({ icon: 'info', title: 'Pieza removida' });
  }

  function calculateTotals() {
    const totalQty = cart.reduce((acc, item) => acc + item.qty, 0);
    const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

    const discount = activeCoupon ? subtotal * activeCoupon.rate : 0;
    const afterDiscount = Math.max(0, subtotal - discount);

    const shippingMethod = $('#shippingMethod').val();
    let shipping = 0;

    if (cart.length > 0) {
      if (shippingMethod === 'standard') {
        shipping = afterDiscount >= 2500 ? 0 : 149;
      } else if (shippingMethod === 'vault') {
        shipping = 299;
      } else {
        shipping = 0;
      }
    }

    const total = afterDiscount + shipping;
    return { totalQty, subtotal, discount, shipping, total };
  }

  function renderCart() {
    const $list = $('#cartItemsList');
    $list.empty();

    if (cart.length === 0) {
      $list.html(`
        <div class="empty-cart">
          <i class="fa-solid fa-box-open"></i>
          <p>Tu bóveda está vacía.<br />Agrega una pieza arriba o desde la vitrina.</p>
        </div>
      `);
    } else {
      cart.forEach((item) => {
        const lineTotal = item.price * item.qty;
        const itemHtml = `
          <div class="cart-item" data-uid="${item.uid}">
            <div class="cart-item-top">
              <div>
                <div class="cart-item-name">${escapeHtml(item.name)}</div>
                <div class="cart-item-badges">
                  <span class="mini-badge">${escapeHtml(item.category)}</span>
                  <span class="mini-badge">${escapeHtml(item.rarity)}</span>
                </div>
              </div>
              <button type="button" class="btn-remove-item js-remove-item" title="Eliminar">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>

            <div class="cart-item-bottom">
              <span class="unit-price">${formatMoney(item.price)} c/u</span>

              <div class="cart-qty-control">
                <button type="button" class="cart-qty-btn js-qty-minus" aria-label="Menos">
                  <i class="fa-solid fa-minus"></i>
                </button>
                <span class="cart-qty-val">${item.qty}</span>
                <button type="button" class="cart-qty-btn js-qty-plus" aria-label="Más">
                  <i class="fa-solid fa-plus"></i>
                </button>
              </div>

              <span class="line-total">${formatMoney(lineTotal)}</span>
            </div>
          </div>
        `;
        $list.append(itemHtml);
      });
    }

    // Actualizar totales
    const totals = calculateTotals();
    $('#summaryQty').text(totals.totalQty);
    $('#summarySubtotal').text(formatMoney(totals.subtotal));
    $('#summaryShipping').text(
      cart.length > 0 && totals.shipping === 0 ? 'GRATIS' : formatMoney(totals.shipping)
    );
    $('#summaryTotal').text(formatMoney(totals.total));

    if (activeCoupon && totals.discount > 0) {
      $('#summaryDiscountRow').removeClass('hidden');
      $('#discountLabel').text(activeCoupon.label);
      $('#summaryDiscount').text(`-${formatMoney(totals.discount)}`);
    } else {
      $('#summaryDiscountRow').addClass('hidden');
    }

    // Actualizar barra superior
    $('#headerCartCount').text(totals.totalQty);
    $('#headerCartTotal').text(formatMoney(totals.total));
  }

  // Eventos dentro del carrito (delegación jQuery)
  $('#cartItemsList').on('click', '.js-qty-minus', function () {
    const uid = $(this).closest('.cart-item').data('uid');
    updateItemQty(uid, -1);
  });

  $('#cartItemsList').on('click', '.js-qty-plus', function () {
    const uid = $(this).closest('.cart-item').data('uid');
    updateItemQty(uid, 1);
  });

  $('#cartItemsList').on('click', '.js-remove-item', function () {
    const uid = $(this).closest('.cart-item').data('uid');
    removeItem(uid);
  });

  $('#shippingMethod').on('change', renderCart);

  // Vaciar carrito con SweetAlert2
  $('#clearCartBtn').on('click', function () {
    if (cart.length === 0) {
      Toast.fire({ icon: 'info', title: 'El carrito ya está vacío' });
      return;
    }

    Swal.fire({
      title: '¿Vaciar tu bóveda?',
      text: 'Se eliminarán todas las piezas agregadas al carrito.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, vaciar',
      cancelButtonText: 'Cancelar',
      background: '#161c2e',
      color: '#f3f6fc',
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#334155'
    }).then((result) => {
      if (result.isConfirmed) {
        cart = [];
        activeCoupon = null;
        $('#activeCouponBadge').addClass('hidden').empty();
        saveCart();
        renderCart();
        Toast.fire({ icon: 'success', title: 'Carrito vaciado' });
      }
    });
  });

  // Cupones
  $('#applyCouponBtn').on('click', function () {
    const code = $.trim($('#couponInput').val()).toUpperCase();
    if (!code) return;

    if (COUPONS[code]) {
      activeCoupon = { code, ...COUPONS[code] };
      $('#couponInput').val('');
      $('#activeCouponBadge')
        .removeClass('hidden')
        .html(`
          <span><i class="fa-solid fa-ticket"></i> Cupón <strong>${code}</strong> (${activeCoupon.label})</span>
          <button type="button" id="removeCouponBtn" title="Quitar cupón"><i class="fa-solid fa-xmark"></i></button>
        `);
      renderCart();
      Toast.fire({ icon: 'success', title: `Cupón ${code} aplicado` });
    } else {
      Toast.fire({ icon: 'error', title: 'Cupón inválido (Prueba VAULT10 o COLLECT20)' });
    }
  });

  $('#activeCouponBadge').on('click', '#removeCouponBtn', function () {
    activeCoupon = null;
    $('#activeCouponBadge').addClass('hidden').empty();
    renderCart();
    Toast.fire({ icon: 'info', title: 'Cupón removido' });
  });

  // Finalizar compra
  $('#checkoutBtn').on('click', function () {
    if (cart.length === 0) {
      Swal.fire({
        icon: 'info',
        title: 'Tu carrito está vacío',
        text: 'Agrega al menos una pieza de colección antes de finalizar.',
        background: '#161c2e',
        color: '#f3f6fc',
        confirmButtonColor: '#f59e0b'
      });
      return;
    }

    const totals = calculateTotals();
    const folio = 'VC-' + Math.floor(100000 + Math.random() * 900000);
    const itemsSummary = cart
      .map((i) => `<li style="margin-bottom:4px;">${i.qty}× <strong>${escapeHtml(i.name)}</strong> (${formatMoney(i.price * i.qty)})</li>`)
      .join('');

    Swal.fire({
      title: 'Confirmar Pedido Collector',
      html: `
        <div style="text-align:left; font-size:0.9rem; color:#cbd5e1;">
          <p style="margin-bottom:8px;">Piezas seleccionadas (<strong>${totals.totalQty}</strong>):</p>
          <ul style="padding-left:18px; max-height:140px; overflow-y:auto; margin-bottom:12px;">
            ${itemsSummary}
          </ul>
          <div style="border-top:1px solid rgba(255,255,255,0.1); padding-top:10px; display:flex; justify-content:space-between;">
            <span>Total a pagar:</span>
            <strong style="color:#f59e0b; font-size:1.15rem;">${formatMoney(totals.total)}</strong>
          </div>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Confirmar Compra',
      cancelButtonText: 'Seguir viendo',
      background: '#161c2e',
      color: '#f3f6fc',
      confirmButtonColor: '#f59e0b',
      cancelButtonColor: '#334155'
    }).then((result) => {
      if (result.isConfirmed) {
        cart = [];
        activeCoupon = null;
        $('#activeCouponBadge').addClass('hidden').empty();
        saveCart();
        renderCart();

        Swal.fire({
          icon: 'success',
          title: '¡Reserva Confirmada!',
          html: `Tu pedido con folio <strong style="color:#f59e0b;">#${folio}</strong> ha sido registrado. ¡Gracias por coleccionar con VaultCollect!`,
          background: '#161c2e',
          color: '#f3f6fc',
          confirmButtonColor: '#f59e0b'
        });
      }
    });
  });

  // Scroll suave al carrito desde el header (útil en móvil)
  $('#scrollToCartBtn').on('click', function () {
    $('html, body').animate(
      { scrollTop: $('#cartSection').offset().top - 80 },
      350
    );
  });

  // Inicialización inicial
  renderCatalog();
  renderCart();
  updateFormPreview();
});
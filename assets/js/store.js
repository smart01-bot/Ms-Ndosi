(() => {
  "use strict";
  const config = window.MS_NDOSI_CONFIG || {};
  const state = { products: [], category: "All", search: "", cart: readCart() };
  const $ = (selector) => document.querySelector(selector);
  const money = new Intl.NumberFormat("en-TZ", { style: "currency", currency: "TZS", maximumFractionDigits: 0 });
  const digits = (value) => String(value || "").replace(/\D/g, "");
  const phone = digits(config.whatsappNumber || "255784984384");

  function readCart() {
    try { return JSON.parse(localStorage.getItem("ms-ndosi-cart") || "{}"); }
    catch (_) { return {}; }
  }
  function saveCart() {
    try { localStorage.setItem("ms-ndosi-cart", JSON.stringify(state.cart)); } catch (_) {}
  }
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }
  function priceNumber(value) {
    const parsed = Number(String(value == null ? "" : value).replace(/[^0-9.]/g, ""));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  function displayPrice(product) {
    return product.price ? escapeHtml(product.price) : "Price on request";
  }
  function isPublished(product) {
    return product && product.published === true;
  }
  function unavailable(product) {
    return String(product.availability || "").toLowerCase().includes("sold");
  }
  function categoryList() {
    return ["All", ...new Set(state.products.map((item) => item.category).filter(Boolean))];
  }
  function visibleProducts() {
    return state.products.filter((product) => {
      const matchesCategory = state.category === "All" || product.category === state.category;
      const phrase = (product.name + " " + (product.category || "") + " " + (product.description || "")).toLowerCase();
      return matchesCategory && phrase.includes(state.search);
    }).sort((a, b) => Number(a.sortOrder || 100) - Number(b.sortOrder || 100));
  }
  function renderFilters() {
    const host = $("#categoryFilters");
    if (!host) return;
    host.innerHTML = categoryList().map((category) =>
      '<button type="button" class="filter ' + (state.category === category ? "active" : "") +
      '" data-category-filter="' + escapeHtml(category) + '">' + escapeHtml(category) + "</button>"
    ).join("");
  }
  function renderProducts() {
    const host = $("#productGrid");
    if (!host) return;
    const products = visibleProducts();
    if (!products.length) {
      const message = state.products.length
        ? "No snacks match that search. Try another name or category."
        : "New snack favourites will appear here soon. Message Ms Ndosi to ask what's available today.";
      host.innerHTML = '<div class="empty-state"><span>✳</span><h3>' +
        (state.products.length ? "Nothing found just yet." : "The menu is getting ready.") +
        "</h3><p>" + escapeHtml(message) +
        '</p><a class="button green" href="https://wa.me/' + phone +
        '" target="_blank" rel="noopener">Ask on WhatsApp ↗</a></div>';
      return;
    }
    host.innerHTML = products.map((product) => {
      const sold = unavailable(product);
      const image = product.image ? '<img class="product-image" loading="lazy" src="' +
        escapeHtml(product.image) + '" alt="' + escapeHtml(product.imageAlt || product.name) +
        '" onerror="this.style.display=\'none\'">' :
        '<div class="product-image" role="img" aria-label="Photo coming soon"></div>';
      return '<article class="product-card">' + image +
        '<div class="product-info"><span class="meta">' + escapeHtml(product.category || "Snack") +
        '</span><h3>' + escapeHtml(product.name) + '</h3><p>' +
        escapeHtml(product.description || "A Ms Ndosi favourite.") + '</p>' +
        '<div class="product-bottom"><div><div class="product-price">' + displayPrice(product) +
        '</div><div class="stock ' + (sold ? "sold" : "") + '">' +
        escapeHtml(product.availability || "Ask for availability") + '</div></div>' +
        '<button type="button" class="add-button" data-add="' + escapeHtml(product.id) +
        '" ' + (sold ? "disabled" : "") + '>' + (sold ? "Sold out" : "Add to bag +") +
        "</button></div></div></article>";
    }).join("");
  }
  function cartProducts() {
    return Object.entries(state.cart).map(([id, quantity]) => {
      const product = state.products.find((item) => String(item.id) === String(id));
      return product ? { product, quantity: Math.max(1, Number(quantity) || 1) } : null;
    }).filter(Boolean);
  }
  function renderCart() {
    const items = cartProducts();
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    $("#cartCount").textContent = count;
    const host = $("#cartItems");
    if (!items.length) {
      host.innerHTML = '<p>Your bag is waiting for something crunchy. Add a snack from the menu to get started.</p>';
      $("#cartTotal").textContent = "We'll confirm on WhatsApp";
      return;
    }
    host.innerHTML = items.map(({ product, quantity }) =>
      '<div class="cart-line"><div><strong>' + escapeHtml(product.name) +
      '</strong><span>' + displayPrice(product) + "</span></div>" +
      '<div class="qty-controls"><button type="button" data-qty="' + escapeHtml(product.id) +
      '" data-change="-1" aria-label="Remove one">−</button><b>' + quantity +
      '</b><button type="button" data-qty="' + escapeHtml(product.id) +
      '" data-change="1" aria-label="Add one">+</button></div></div>'
    ).join("");
    const allPriced = items.every(({ product }) => priceNumber(product.price) > 0);
    const total = items.reduce((sum, item) => sum + priceNumber(item.product.price) * item.quantity, 0);
    $("#cartTotal").textContent = allPriced ? money.format(total) : "Confirm prices on WhatsApp";
  }
  function addToCart(id) {
    const product = state.products.find((item) => String(item.id) === String(id));
    if (!product || unavailable(product)) return;
    state.cart[id] = Math.min(99, (Number(state.cart[id]) || 0) + 1);
    saveCart(); renderCart(); openCart();
  }
  function changeQuantity(id, change) {
    const next = (Number(state.cart[id]) || 0) + Number(change);
    if (next <= 0) delete state.cart[id];
    else state.cart[id] = Math.min(99, next);
    saveCart(); renderCart();
  }
  function openCart() {
    $("#cartBackdrop").hidden = false;
    $("#cartDrawer").classList.add("open");
    $("#cartDrawer").setAttribute("aria-hidden", "false");
  }
  function closeCart() {
    $("#cartBackdrop").hidden = true;
    $("#cartDrawer").classList.remove("open");
    $("#cartDrawer").setAttribute("aria-hidden", "true");
  }
  function orderMessage(form, items) {
    const fields = new FormData(form);
    const rows = items.map(({ product, quantity }) => {
      const unit = product.price ? product.price : "price to confirm";
      return "• " + product.name + " × " + quantity + " — " + unit;
    });
    const allPriced = items.every(({ product }) => priceNumber(product.price) > 0);
    const total = items.reduce((sum, item) => sum + priceNumber(item.product.price) * item.quantity, 0);
    return [
      "Hello Ms Ndosi! I'd like to place an order:",
      "",
      rows.join("\n"),
      "",
      "Estimated total: " + (allPriced ? money.format(total) : "Please confirm"),
      "Name: " + fields.get("customerName"),
      "Phone: " + fields.get("customerPhone"),
      "Fulfilment: " + fields.get("fulfilment"),
      "Location: " + (fields.get("location") || "Not specified"),
      "Notes: " + (fields.get("notes") || "None"),
      "",
      "Please confirm availability and the order total. Thank you!"
    ].join("\n");
  }
  function recordOrder(payload) {
    const endpoint = String(config.orderRegisterUrl || "").trim();
    if (!endpoint) return;
    try {
      const blob = new Blob([JSON.stringify(payload)], { type: "text/plain;charset=utf-8" });
      navigator.sendBeacon(endpoint, blob);
    } catch (error) {
      console.warn("Order register could not be called.", error);
    }
  }
  function checkout(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const items = cartProducts();
    if (!items.length) {
      $("#checkoutStatus").textContent = "Your bag is empty. Add a snack first.";
      return;
    }
    const fields = new FormData(form);
    if (String(fields.get("website") || "").trim()) return;
    const message = orderMessage(form, items);
    const total = items.reduce((sum, item) => sum + priceNumber(item.product.price) * item.quantity, 0);
    recordOrder({
      customer: { name: fields.get("customerName"), phone: fields.get("customerPhone") },
      fulfilment: fields.get("fulfilment"), location: fields.get("location"),
      notes: fields.get("notes"), items: items.map(({ product, quantity }) => ({
        id: product.id, name: product.name, category: product.category,
        quantity, price: product.price || ""
      })),
      estimatedTotal: total,
      whatsappHandoff: "Prepared — customer send not verified",
      whatsappMessage: message
    });
    $("#checkoutStatus").textContent = "WhatsApp is opening. Please press Send there to submit your order.";
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(message), "_blank", "noopener");
  }
  function initMobileMenu() {
    const button = $("#mobileMenuButton"), overlay = $("#mobileMenuOverlay");
    const sidebar = $("#mobileMenuSidebar"), close = $("#mobileMenuClose");
    const closeMenu = () => {
      overlay.hidden = true;
      sidebar.classList.add("-translate-x-full");
      sidebar.setAttribute("aria-hidden", "true");
      button.setAttribute("aria-expanded", "false");
    };
    button.addEventListener("click", () => {
      overlay.hidden = false;
      sidebar.classList.remove("-translate-x-full");
      sidebar.setAttribute("aria-hidden", "false");
      button.setAttribute("aria-expanded", "true");
    });
    close.addEventListener("click", closeMenu);
    overlay.addEventListener("click", closeMenu);
    sidebar.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") { closeMenu(); closeCart(); } });
  }

  let revealObserver = null;
  function watchRevealElements(scope) {
    if (!revealObserver || !scope) return;
    scope.querySelectorAll(".section .intro, .category-tiles, .menu-head, .catalogue-tools, .faq-list, .visit-grid, .reviews .kicker").forEach((element) => {
      if (element.dataset.revealReady) return;
      element.dataset.revealReady = "true";
      revealObserver.observe(element);
    });
    scope.querySelectorAll(".category-tiles .tile").forEach((element) => {
      if (!element.dataset.revealReady) element.dataset.revealReady = "true";
    });
  }
  function initScrollMotion() {
    if (!("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("motion-ready");
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
    watchRevealElements(document);
  }

  async function loadProducts() {
    try {
      const response = await fetch("assets/data/products.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Catalogue request failed: " + response.status);
      const data = await response.json();
      state.products = Array.isArray(data.products) ? data.products.filter(isPublished) : [];
    } catch (error) {
      console.error(error);
      state.products = [];
    }
    renderFilters(); renderProducts(); renderCart();
    watchRevealElements(document);
  }
  document.addEventListener("DOMContentLoaded", () => {
    initMobileMenu();
    initScrollMotion();
    $("#cartOpenButton").addEventListener("click", openCart);
    $("#cartCloseButton").addEventListener("click", closeCart);
    $("#cartBackdrop").addEventListener("click", closeCart);
    $("#checkoutForm").addEventListener("submit", checkout);
    $("#productSearch").addEventListener("input", (event) => {
      state.search = event.target.value.toLowerCase().trim(); renderProducts();
    });
    $("#categoryFilters").addEventListener("click", (event) => {
      const button = event.target.closest("[data-category-filter]");
      if (!button) return;
      state.category = button.dataset.categoryFilter; renderFilters(); renderProducts();
    });
    $("#productGrid").addEventListener("click", (event) => {
      const button = event.target.closest("[data-add]");
      if (button) addToCart(button.dataset.add);
    });
    $("#cartItems").addEventListener("click", (event) => {
      const button = event.target.closest("[data-qty]");
      if (button) changeQuantity(button.dataset.qty, Number(button.dataset.change));
    });
    document.querySelectorAll("[data-category]").forEach((link) => link.addEventListener("click", () => {
      state.category = link.dataset.category; renderFilters(); renderProducts();
    }));
    if (window.lucide) window.lucide.createIcons();
    renderCart(); loadProducts();
  });
})();
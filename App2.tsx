import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Home,
  Search,
  User,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  Bell,
  SlidersHorizontal,
  Plus,
  Minus,
  Check,
  ShieldCheck,
  Truck,
  Sparkles,
  Tag,
  Heart,
  MapPin,
  HelpCircle,
  RotateCcw,
  X,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Info,
  AlertCircle,
  Loader2,
  Trash2,
  ExternalLink,
  Layers,
  Menu,
  PackageCheck
} from 'lucide-react';

// ============================================================================
// PRODUCTION CONFIGURATION & LIVE API MAPPING ENGINE (NO MOCK PRODUCTS)
// ============================================================================

const PRODUCTS_API_URL =
  'https://axednjikcambzbkxyqpp.supabase.co/functions/v1/trx-products';

const STORAGE_KEYS = {
  CART: 'istore_prod_cart_v1',
  ORDERS: 'istore_prod_orders_v1',
  WISHLIST: 'istore_prod_wishlist_v1',
  SHIPPING: 'istore_prod_shipping_v1'
};

/**
 * Fallback placeholder handler saat URL gambar gagal dimuat
 */
function handleImageFallback(e, label = 'Product') {
  e.currentTarget.onerror = null;
  e.currentTarget.src = `https://placehold.co/800x800/F2F2F7/1C1C1E?text=${encodeURIComponent(
    label
  )}`;
}

/**
 * Mengelompokkan & memetakan raw JSON dari Supabase endpoint ke skema target:
 * - Product_Information
 * - Product_Status
 * - Product_Link
 * - Product_Labels
 * - Variants[]
 */
function mapRawProductsToSchema(rawItems) {
  if (!Array.isArray(rawItems)) return [];

  const groupedMap = new Map();

  rawItems.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;
    const groupKey = String(raw.item_group_id || raw.id || '');
    if (!groupKey) return;

    const numericPrice = Number(raw.price) || 0;
    const hasSalePrice =
      raw.sale_price !== null &&
      raw.sale_price !== undefined &&
      raw.sale_price !== '' &&
      Number(raw.sale_price) > 0;

    const variantEntry = {
      id: String(raw.id || ''),
      color: raw.color || 'Default',
      size: raw.size || 'Standard',
      price: numericPrice,
      sale_price: hasSalePrice ? Number(raw.sale_price) : null,
      sale_price_effective_date: raw.sale_price_effective_date || null,
      image_link:
        raw.image_link ||
        `https://placehold.co/800x800/F2F2F7/1C1C1E?text=${encodeURIComponent(
          raw.title || 'Product'
        )}`,
      additional_image_link: Array.isArray(raw.additional_image_link)
        ? raw.additional_image_link.filter(Boolean)
        : []
    };

    if (!groupedMap.has(groupKey)) {
      groupedMap.set(groupKey, {
        Product_Information: {
          item_group_id: groupKey,
          title: raw.title || 'Untitled Product',
          description: raw.description || 'Tidak ada deskripsi produk.',
          brand: raw.brand || 'General',
          product_type: raw.product_type || 'General',
          google_product_category: raw.google_product_category || null,
          fb_product_category: raw.fb_product_category || null
        },
        Product_Status: {
          availability: raw.availability || 'in stock',
          condition: raw.condition || 'new',
          quantity_to_sell_on_facebook:
            raw.quantity_to_sell_on_facebook ?? 0
        },
        Product_Link: {
          link: raw.link || ''
        },
        Product_Labels: {
          custom_label_0: raw.custom_label_0 || null,
          custom_label_1: raw.custom_label_1 || null,
          custom_label_2: raw.custom_label_2 || null,
          custom_label_3: raw.custom_label_3 || null,
          custom_label_4: raw.custom_label_4 || null
        },
        Variants: [variantEntry]
      });
    } else {
      const existing = groupedMap.get(groupKey);
      const alreadyExists = existing.Variants.some(
        (v) => v.id === variantEntry.id
      );
      if (!alreadyExists) {
        existing.Variants.push(variantEntry);
      }
    }
  });

  return Array.from(groupedMap.values());
}

/**
 * Mengambil segmen terakhir dari product_type (mis. "Electronics > Audio" -> "Audio")
 */
function extractShortCategory(productType) {
  if (!productType) return 'General';
  const parts = String(productType)
    .split('>')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts[parts.length - 1] || 'General';
}

/**
 * Mengonversi nama warna varian menjadi hex visual swatch iOS
 */
function resolveColorHex(colorName) {
  const normalized = String(colorName || '').toLowerCase();
  const palette = {
    white: '#F5F5F7',
    black: '#1C1C1E',
    silver: '#D1D1D6',
    grey: '#8E8E93',
    gray: '#8E8E93',
    space: '#48484A',
    midnight: '#191923',
    starlight: '#F0ECE1',
    gold: '#D4AF37',
    rose: '#E0BFB8',
    pink: '#FF2D55',
    red: '#FF3B30',
    blue: '#007AFF',
    navy: '#1D3557',
    green: '#34C759',
    yellow: '#FFCC00',
    orange: '#FF9500',
    purple: '#AF52DE',
    titanium: '#8A8A8E',
    brown: '#8E6240',
    tan: '#C19A6B'
  };
  for (const [key, hex] of Object.entries(palette)) {
    if (normalized.includes(key)) return hex;
  }
  return '#636366';
}

function safeReadStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / private browsing errors
  }
}

function renderPriceBadge(amount, sizeClass = 'text-[15px] font-bold') {
  const num = Math.round(Number(amount) || 0);
  const formattedNum = num.toLocaleString('en-US');
  return (
    <span className={`inline-flex items-baseline gap-0.5 ${sizeClass}`}>
      <span className="text-[0.72em] font-semibold opacity-80">RM</span>
      <span>{formattedNum}</span>
    </span>
  );
}

function formatMYR(amount) {
  return renderPriceBadge(amount, 'text-[15px] font-bold');
}

function formatCompactMYR(amount) {
  return renderPriceBadge(amount, 'text-[15px] font-bold');
}

// ============================================================================
// MAIN APPLICATION COMPONENT (FINAL PRODUCTION)
// ============================================================================

export default function App() {
  // --------------------------------------------------------------------------
  // 1. LIVE API CATALOG STATE (STRICTLY NO MOCK PRODUCTS)
  // --------------------------------------------------------------------------
  const [mappedProducts, setMappedProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [lastSyncedTime, setLastSyncedTime] = useState(null);

  const fetchProductsFromAPI = useCallback(async () => {
    setIsLoadingProducts(true);
    setFetchError(null);
    try {
      const response = await fetch(PRODUCTS_API_URL, {
        method: 'GET',
        headers: {
          Accept: 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}: Failed to load catalog from server`
        );
      }

      const json = await response.json();
      const rawArray = Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.products)
        ? json.products
        : [];

      const mapped = mapRawProductsToSchema(rawArray);
      setMappedProducts(mapped);
      setLastSyncedTime(
        new Date().toLocaleTimeString('en-MY', {
          hour: '2-digit',
          minute: '2-digit'
        })
      );
    } catch (err) {
      setFetchError(
        err?.message || 'Unable to connect to the products endpoint.'
      );
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    fetchProductsFromAPI();
  }, [fetchProductsFromAPI]);

  // --------------------------------------------------------------------------
  // 2. NAVIGATION TREE STATE (`App` vs `Standalone`)
  // --------------------------------------------------------------------------
  const [shellMode, setShellMode] = useState('app'); // 'app' | 'standalone'
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'shop' | 'profile'
  const [standalonePage, setStandalonePage] = useState(null); // 'productDetail' | 'cart' | 'checkout' | 'orderDetail'
  const [navHistory, setNavHistory] = useState([]);

  // Entity Selection State
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  // --------------------------------------------------------------------------
  // 3. OVERLAYS SYSTEM STATE
  // (Modal, BottomSheet, Drawer, Dialog, Popover, Tooltip, Toast, Loading)
  // --------------------------------------------------------------------------
  const [activeModal, setActiveModal] = useState(null);
  const [activeBottomSheet, setActiveBottomSheet] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeDialog, setActiveDialog] = useState(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState(null);
  const [toast, setToast] = useState(null);
  const [globalLoadingOverlay, setGlobalLoadingOverlay] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // --------------------------------------------------------------------------
  // 4. PERSISTENT CART, ORDERS, WISHLIST & SHIPPING STATE
  // --------------------------------------------------------------------------
  const [cart, setCart] = useState(() =>
    safeReadStorage(STORAGE_KEYS.CART, [])
  );
  const [orders, setOrders] = useState(() =>
    safeReadStorage(STORAGE_KEYS.ORDERS, [])
  );
  const [wishlist, setWishlist] = useState(() =>
    safeReadStorage(STORAGE_KEYS.WISHLIST, [])
  );
  const [shippingForm, setShippingForm] = useState(() =>
    safeReadStorage(STORAGE_KEYS.SHIPPING, {
      fullName: 'Alex Rivera',
      address: '200 Jalan Bukit Bintang',
      city: 'Kuala Lumpur, 55100',
      phone: '+60 12-889 4412'
    })
  );

  useEffect(() => safeWriteStorage(STORAGE_KEYS.CART, cart), [cart]);
  useEffect(() => safeWriteStorage(STORAGE_KEYS.ORDERS, orders), [orders]);
  useEffect(() => safeWriteStorage(STORAGE_KEYS.WISHLIST, wishlist), [wishlist]);
  useEffect(
    () => safeWriteStorage(STORAGE_KEYS.SHIPPING, shippingForm),
    [shippingForm]
  );

  const [notifications, setNotifications] = useState([
    {
      id: 'notif-live-sync',
      title: 'Live Catalog Active',
      body: 'All items are synced directly from Supabase trx-products.',
      time: 'Just now',
      unread: true
    },
    {
      id: 'notif-free-ship',
      title: 'Free Priority Shipping',
      body: 'Complimentary shipping on orders over RM500.',
      time: 'Today',
      unread: false
    }
  ]);

  // Search, Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [sortBy, setSortBy] = useState('featured');
  const [paymentMethod, setPaymentMethod] = useState('apple_pay');

  // --------------------------------------------------------------------------
  // 5. DERIVED DATA FROM LIVE MAPPED PRODUCTS
  // --------------------------------------------------------------------------
  const categories = useMemo(() => {
    const set = new Set(['All']);
    mappedProducts.forEach((p) => {
      set.add(extractShortCategory(p.Product_Information.product_type));
    });
    return Array.from(set);
  }, [mappedProducts]);

  const brands = useMemo(() => {
    const set = new Set(['All']);
    mappedProducts.forEach((p) => {
      if (p.Product_Information.brand) set.add(p.Product_Information.brand);
    });
    return Array.from(set);
  }, [mappedProducts]);

  const filteredProducts = useMemo(() => {
    const list = mappedProducts.filter((prod) => {
      const cat = extractShortCategory(prod.Product_Information.product_type);
      const matchesCat = selectedCategory === 'All' || cat === selectedCategory;
      const matchesBrand =
        selectedBrand === 'All' ||
        prod.Product_Information.brand === selectedBrand;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        prod.Product_Information.title.toLowerCase().includes(q) ||
        prod.Product_Information.brand.toLowerCase().includes(q) ||
        prod.Product_Information.description.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q);
      return matchesCat && matchesBrand && matchesSearch;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => {
        const pa = a.Variants[0]?.sale_price ?? a.Variants[0]?.price ?? 0;
        const pb = b.Variants[0]?.sale_price ?? b.Variants[0]?.price ?? 0;
        return pa - pb;
      });
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => {
        const pa = a.Variants[0]?.sale_price ?? a.Variants[0]?.price ?? 0;
        const pb = b.Variants[0]?.sale_price ?? b.Variants[0]?.price ?? 0;
        return pb - pa;
      });
    }
    return list;
  }, [mappedProducts, selectedCategory, selectedBrand, searchQuery, sortBy]);

  const popularProducts = useMemo(() => {
    if (!mappedProducts.length) return [];
    const shuffled = [...mappedProducts];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, 8);
  }, [mappedProducts]);

  const flashSaleProducts = useMemo(() => {
    if (!mappedProducts.length) return [];
    const discounted = mappedProducts.filter(
      (p) =>
        p.Variants[0]?.sale_price !== null &&
        p.Variants[0]?.sale_price !== undefined &&
        p.Variants[0]?.sale_price < p.Variants[0]?.price
    );
    return discounted.length > 0 ? discounted : mappedProducts.slice(0, 6);
  }, [mappedProducts]);

  const selectedProduct = useMemo(() => {
    if (!mappedProducts.length) return null;
    return (
      mappedProducts.find(
        (p) => p.Product_Information.item_group_id === selectedGroupId
      ) || mappedProducts[0]
    );
  }, [mappedProducts, selectedGroupId]);

  const selectedOrder = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  }, [orders, selectedOrderId]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      Math.round(
        cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
      ),
    [cart]
  );

  const shippingFee = cartSubtotal === 0 || cartSubtotal >= 500 ? 0 : 15;
  const taxAmount = Math.round(cartSubtotal * 0.11);
  const cartTotal = Math.round(cartSubtotal + shippingFee + taxAmount);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  // --------------------------------------------------------------------------
  // 6. NAVIGATION STACK HELPERS (`App` <-> `Standalone`)
  // --------------------------------------------------------------------------
  const pushStandalonePage = (pageName) => {
    setNavHistory((prev) => [
      ...prev,
      { shellMode, activeTab, standalonePage }
    ]);
    setStandalonePage(pageName);
    setShellMode('standalone');
  };

  const handleBack = () => {
    if (navHistory.length === 0) {
      setShellMode('app');
      setStandalonePage(null);
      return;
    }
    const last = navHistory[navHistory.length - 1];
    setNavHistory((prev) => prev.slice(0, -1));
    setShellMode(last.shellMode);
    setActiveTab(last.activeTab);
    setStandalonePage(last.standalonePage);
  };

  const switchMainTab = (tab) => {
    setNavHistory([]);
    setShellMode('app');
    setStandalonePage(null);
    setActiveTab(tab);
  };

  const openProductDetail = (itemGroupId) => {
    setSelectedGroupId(itemGroupId);
    setSelectedVariantIdx(0);
    setSelectedImageIdx(0);
    pushStandalonePage('productDetail');
  };

  const openCartPage = () => {
    if (shellMode === 'standalone' && standalonePage === 'cart') return;
    pushStandalonePage('cart');
  };

  const openCheckoutPage = () => {
    pushStandalonePage('checkout');
  };

  const openOrderDetail = (orderId) => {
    setSelectedOrderId(orderId);
    pushStandalonePage('orderDetail');
  };

  // --------------------------------------------------------------------------
  // 7. CART & ORDER EXECUTION HANDLERS
  // --------------------------------------------------------------------------
  const handleAddToCart = (mappedProduct, variant) => {
    if (!mappedProduct || !variant) return;
    const isAvailable =
      mappedProduct.Product_Status.availability?.toLowerCase() === 'in stock';
    if (!isAvailable) {
      showToast('Product is currently out of stock', 'error');
      return;
    }

    const unitPrice = variant.sale_price ?? variant.price;
    const cartKey = `${mappedProduct.Product_Information.item_group_id}::${variant.id}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.key === cartKey ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          key: cartKey,
          itemGroupId: mappedProduct.Product_Information.item_group_id,
          variantId: variant.id,
          title: mappedProduct.Product_Information.title,
          brand: mappedProduct.Product_Information.brand,
          color: variant.color,
          size: variant.size,
          unitPrice,
          originalPrice: variant.price,
          image: variant.image_link,
          quantity: 1
        }
      ];
    });

    showToast(`${mappedProduct.Product_Information.title} added to Cart`);
    openCartPage();
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const toggleWishlist = (itemGroupId, e) => {
    if (e) e.stopPropagation();
    setWishlist((prev) =>
      prev.includes(itemGroupId)
        ? prev.filter((id) => id !== itemGroupId)
        : [...prev, itemGroupId]
    );
  };

  const handlePlaceOrder = () => {
    if (cart.length === 0) return;
    if (
      !shippingForm.fullName.trim() ||
      !shippingForm.address.trim() ||
      !shippingForm.city.trim()
    ) {
      showToast('Please complete your shipping address first', 'error');
      return;
    }

    setGlobalLoadingOverlay(true);

    setTimeout(() => {
      const newOrderId = `TRX-${Math.floor(100000 + Math.random() * 900000)}`;
      const paymentLabel =
        paymentMethod === 'apple_pay'
          ? 'Apple Pay •••• 4821'
          : paymentMethod === 'card'
          ? 'Credit / Debit Card •••• 8834'
          : 'Instant Virtual Account';

      const newOrder = {
        id: newOrderId,
        date: new Date().toLocaleDateString('en-MY', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }),
        status: 'Processing',
        subtotal: cartSubtotal,
        shipping: shippingFee,
        tax: taxAmount,
        total: cartTotal,
        paymentMethod: paymentLabel,
        shippingAddress: `${shippingForm.fullName} — ${shippingForm.address}, ${shippingForm.city}`,
        items: [...cart],
        timeline: [
          { title: 'Order Placed', time: 'Just now', done: true },
          { title: 'Payment Verified', time: 'Completed', done: true },
          {
            title: 'Warehouse Packing',
            time: 'Estimated today',
            done: false
          },
          { title: 'Shipped by Courier', time: 'Estimated tomorrow', done: false }
        ]
      };

      setOrders((prev) => [newOrder, ...prev]);
      setCart([]);
      setGlobalLoadingOverlay(false);
      setSelectedOrderId(newOrderId);
      setStandalonePage('orderDetail');
      showToast('Order placed successfully!');
    }, 650);
  };

  const handleReorder = (order) => {
    setCart(order.items.map((item) => ({ ...item })));
    pushStandalonePage('cart');
    showToast('Order items restored to Cart');
  };

  // ==========================================================================
  // RENDER: APP PAGES (Home, Shop, Profile)
  // ==========================================================================

  const renderHomePage = () => {
    const heroProduct = mappedProducts[0];

    if (isLoadingProducts) {
      return (
        <div className="p-4 space-y-4">
          <div className="h-44 rounded-[26px] bg-white animate-pulse" />
          <div className="flex gap-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-9 w-24 rounded-full bg-white animate-pulse"
              />
            ))}
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-[22px] bg-white animate-pulse"
              />
            ))}
          </div>
        </div>
      );
    }

    if (fetchError) {
      return (
        <div className="p-6 text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-[#FF3B30]/10 text-[#FF3B30] flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h3 className="text-[17px] font-bold text-[#1C1C1E]">
            Failed to Load Catalog
          </h3>
          <p className="text-[13px] text-[#8E8E93]">{fetchError}</p>
          <button
            onClick={fetchProductsFromAPI}
            className="px-5 py-2.5 rounded-full bg-[#007AFF] text-white text-[14px] font-semibold active:scale-95 transition-transform"
          >
            Reload API
          </button>
        </div>
      );
    }

    if (mappedProducts.length === 0) {
      return (
        <div className="p-6 text-center space-y-3">
          <h3 className="text-[17px] font-bold text-[#1C1C1E]">
            Catalog Empty
          </h3>
          <p className="text-[13px] text-[#8E8E93]">
            No products were returned by the trx-products endpoint.
          </p>
          <button
            onClick={fetchProductsFromAPI}
            className="px-5 py-2.5 rounded-full bg-[#007AFF] text-white text-[14px] font-semibold"
          >
            Refresh
          </button>
        </div>
      );
    }

    return (
      <div className="px-4 pt-3 pb-6 space-y-6">
        {/* Hero Banner from First Live API Product */}
        {heroProduct && (
          <div
            onClick={() =>
              openProductDetail(heroProduct.Product_Information.item_group_id)
            }
            className="relative overflow-hidden rounded-[26px] p-5 text-white shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
            style={{
              background:
                'linear-gradient(135deg, #1C1C1E 0%, #2C2C2E 58%, #007AFF 100%)'
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0 space-y-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-white/15 backdrop-blur-md">
                  <Sparkles className="w-3 h-3 text-[#FFD60A]" />{' '}
                  {heroProduct.Product_Information.brand}
                </span>
                <h2 className="text-[21px] font-bold leading-tight tracking-tight line-clamp-2">
                  {heroProduct.Product_Information.title}
                </h2>
                <p className="text-[12px] text-white/75 line-clamp-2">
                  {heroProduct.Product_Information.description}
                </p>
                <div className="pt-2 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 bg-white text-[#1C1C1E] text-[13px] font-bold px-4 py-1.5 rounded-full shadow-xs">
                    Buy{' '}
                    {formatCompactMYR(
                      heroProduct.Variants[0]?.sale_price ??
                        heroProduct.Variants[0]?.price
                    )}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
              {/* //wadahgambar */}
              <div className="w-24 h-24 aspect-square rounded-2xl bg-white/10 backdrop-blur-md p-2 flex items-center justify-center shrink-0 border border-white/15">
                <img
                  src={heroProduct.Variants[0]?.image_link}
                  alt={heroProduct.Product_Information.title}
                  onError={(e) =>
                    handleImageFallback(e, heroProduct.Product_Information.title)
                  }
                  className="w-full h-full aspect-square object-cover rounded-xl"
                />
              </div>
            </div>
          </div>
        )}

        {/* Flash Sale Section */}
        {flashSaleProducts.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#FF3B30]" />
                <h3 className="text-[16px] font-bold text-[#1C1C1E] tracking-tight">
                  Flash Sale
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#FF3B30] text-white">
                  LIVE
                </span>
              </div>
              <button
                onClick={() =>
                  setActiveModal({
                    title: 'Flash Sale Info',
                    subtitle: 'Real-Time Price Sync',
                    content:
                      'Flash Sale items and promotional prices (sale_price) are synced directly from the trx-products endpoint while stock lasts.'
                  })
                }
                className="text-[12px] font-medium text-[#007AFF] flex items-center gap-1"
              >
                <Info className="w-3.5 h-3.5" /> Info
              </button>
            </div>

            <div
              className="flex gap-3 overflow-x-auto pb-1 ios-scroll-area"
            >
              {flashSaleProducts.map((prod) => {
                const v = prod.Variants[0];
                const hasDiscount =
                  v?.sale_price !== null &&
                  v?.sale_price !== undefined &&
                  v.sale_price < v.price;
                const discount = hasDiscount ? v.price - v.sale_price : 0;
                const activePrice = hasDiscount ? v.sale_price : v?.price ?? 0;

                return (
                  <div
                    key={prod.Product_Information.item_group_id}
                    onClick={() =>
                      openProductDetail(prod.Product_Information.item_group_id)
                    }
                    className="min-w-[235px] bg-white rounded-[22px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.03)] border border-black/[0.04] flex items-center gap-3 active:scale-[0.98] transition-transform cursor-pointer shrink-0"
                  >
                    {/* //wadahgambar */}
                    <div className="w-16 h-16 aspect-square rounded-2xl overflow-hidden bg-[#F2F2F7] shrink-0">
                      <img
                        src={v?.image_link}
                        alt={prod.Product_Information.title}
                        onError={(e) =>
                          handleImageFallback(e, prod.Product_Information.title)
                        }
                        className="w-full h-full aspect-square object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FF3B30]/10 text-[#FF3B30] mb-1">
                        {hasDiscount
                          ? `Flash Save ${formatCompactMYR(discount)}`
                          : 'Flash Deal'}
                      </span>
                      <h4 className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                        {prod.Product_Information.title}
                      </h4>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-[15px] font-bold text-[#1C1C1E]">
                          {formatCompactMYR(activePrice)}
                        </span>
                        {hasDiscount && (
                          <span className="text-[12px] text-[#8E8E93] line-through">
                            {formatCompactMYR(v.price)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Popular Products 2-Column Grid (Up to 8 Random Live API Products) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[16px] font-bold text-[#1C1C1E] tracking-tight">
              Popular Products
            </h3>
            <span className="text-[12px] text-[#8E8E93]">
              {popularProducts.length} Random Items
              {lastSyncedTime ? ` • ${lastSyncedTime}` : ''}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {popularProducts.map((prod) => {
              const v = prod.Variants[0];
              const groupId = prod.Product_Information.item_group_id;
              const isWished = wishlist.includes(groupId);
              const inStock =
                prod.Product_Status.availability?.toLowerCase() === 'in stock';
              const price = v?.sale_price ?? v?.price ?? 0;

              return (
                <div
                  key={groupId}
                  onClick={() => openProductDetail(groupId)}
                  className="bg-white rounded-[22px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.03)] border border-black/[0.04] flex flex-col justify-between active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <div>
                    {/* //wadahgambar */}
                    <div className="relative w-full aspect-square rounded-2xl bg-[#F2F2F7] mb-2.5 overflow-hidden">
                      <img
                        src={v?.image_link}
                        alt={prod.Product_Information.title}
                        onError={(e) =>
                          handleImageFallback(e, prod.Product_Information.title)
                        }
                        className="w-full h-full aspect-square object-cover"
                      />

                      {v?.sale_price && v.sale_price < v.price && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF3B30] text-white">
                          SALE
                        </span>
                      )}

                      <button
                        onClick={(e) => toggleWishlist(groupId, e)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/85 backdrop-blur-md flex items-center justify-center shadow-2xs active:scale-90 transition-transform"
                        aria-label="Save to Wishlist"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            isWished
                              ? 'fill-[#FF3B30] text-[#FF3B30]'
                              : 'text-[#1C1C1E]'
                          }`}
                        />
                      </button>
                    </div>

                    <p className="text-[11px] font-semibold text-[#007AFF] truncate">
                      {prod.Product_Information.brand}
                    </p>
                    <h4 className="text-[14px] font-semibold text-[#1C1C1E] leading-snug truncate mt-0.5">
                      {prod.Product_Information.title}
                    </h4>
                  </div>

                  <div className="flex items-baseline gap-1.5 pt-3 mt-1">
                    <span className="text-[15px] font-bold text-[#1C1C1E]">
                      {formatCompactMYR(price)}
                    </span>
                    {v?.sale_price && v.sale_price < v.price && (
                      <span className="text-[12px] text-[#8E8E93] line-through">
                        {formatCompactMYR(v.price)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderShopPage = () => {
    return (
      <div className="px-4 pt-2 pb-6 space-y-4">
        {/* Search Input + Filter BottomSheet Trigger */}
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 bg-[#E5E5EA]/85 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-[#8E8E93] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, brands, categories..."
              className="w-full bg-transparent text-[15px] text-[#1C1C1E] placeholder-[#8E8E93] focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="p-0.5 rounded-full bg-[#8E8E93]/30 text-[#1C1C1E]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            onClick={() => setActiveBottomSheet('filters')}
            className={`p-2.5 rounded-xl border transition-colors ${
              selectedBrand !== 'All' || sortBy !== 'featured'
                ? 'bg-[#007AFF] text-white border-[#007AFF]'
                : 'bg-white text-[#1C1C1E] border-black/[0.06]'
            }`}
            aria-label="Filter & Sort"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Category Pills */}
        <div
          className="flex gap-2 overflow-x-auto pb-0.5"
          style={{ scrollbarWidth: 'none' }}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#1C1C1E] text-white shadow-xs'
                    : 'bg-white text-[#3A3A3C] border border-black/[0.05]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Status Bar & Tooltip Trigger */}
        <div className="flex items-center justify-between text-[12px] text-[#8E8E93] px-0.5">
          <span>Showing {filteredProducts.length} products from API</span>
          <button
            onClick={() =>
              setActiveTooltip(
                activeTooltip
                  ? null
                  : 'Data synced in real time from trx-products endpoint'
              )
            }
            className="inline-flex items-center gap-1 text-[#007AFF] font-medium"
          >
            <Info className="w-3.5 h-3.5" /> Data Source
          </button>
        </div>

        {/* Product 2-Column Grid */}
        {isLoadingProducts ? (
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-56 rounded-[22px] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center space-y-2 border border-black/[0.04]">
            <Search className="w-8 h-8 text-[#8E8E93] mx-auto" />
            <h4 className="text-[16px] font-semibold text-[#1C1C1E]">
              No products found
            </h4>
            <p className="text-[13px] text-[#8E8E93]">
              Try changing your search query or resetting filters.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('All');
                setSelectedBrand('All');
                setSearchQuery('');
                setSortBy('featured');
              }}
              className="mt-2 px-4 py-2 rounded-full bg-[#007AFF] text-white text-[13px] font-semibold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredProducts.map((prod) => {
              const v = prod.Variants[0];
              const groupId = prod.Product_Information.item_group_id;
              const isWished = wishlist.includes(groupId);
              const inStock =
                prod.Product_Status.availability?.toLowerCase() === 'in stock';

              return (
                <div
                  key={groupId}
                  onClick={() => openProductDetail(groupId)}
                  className="bg-white rounded-[22px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.03)] border border-black/[0.04] flex flex-col justify-between active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <div>
                    {/* //wadahgambar */}
                    <div className="relative w-full aspect-square rounded-2xl bg-[#F2F2F7] mb-2.5 overflow-hidden">
                      <img
                        src={v?.image_link}
                        alt={prod.Product_Information.title}
                        onError={(e) =>
                          handleImageFallback(e, prod.Product_Information.title)
                        }
                        className="w-full h-full aspect-square object-cover"
                      />

                      {v?.sale_price && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF3B30] text-white">
                          SALE
                        </span>
                      )}

                      <button
                        onClick={(e) => toggleWishlist(groupId, e)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/85 backdrop-blur-md flex items-center justify-center shadow-2xs active:scale-90 transition-transform"
                        aria-label="Save to Wishlist"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            isWished
                              ? 'fill-[#FF3B30] text-[#FF3B30]'
                              : 'text-[#1C1C1E]'
                          }`}
                        />
                      </button>
                    </div>

                    <p className="text-[11px] font-semibold text-[#007AFF]">
                      {prod.Product_Information.brand}
                    </p>
                    <h4 className="text-[14px] font-semibold text-[#1C1C1E] leading-snug truncate mt-0.5">
                      {prod.Product_Information.title}
                    </h4>
                  </div>

                  <div className="flex items-baseline gap-1.5 pt-3 mt-1">
                    <span className="text-[15px] font-bold text-[#1C1C1E]">
                      {formatCompactMYR(v?.sale_price ?? v?.price)}
                    </span>
                    {v?.sale_price && v.sale_price < v.price && (
                      <span className="text-[12px] text-[#8E8E93] line-through">
                        {formatCompactMYR(v.price)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderProfilePage = () => {
    return (
      <div className="px-4 pt-3 pb-6 space-y-6">
        {/* Member Profile Card */}
        <div className="bg-white rounded-[24px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] flex items-center gap-3.5">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#007AFF] to-[#5AC8FA] flex items-center justify-center text-white text-[22px] font-bold shrink-0">
            AR
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[18px] font-bold text-[#1C1C1E] truncate">
                {shippingForm.fullName}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#007AFF]/10 text-[#007AFF]">
                MEMBER
              </span>
            </div>
            <p className="text-[13px] text-[#8E8E93] truncate">
              alex.rivera@icloud.com
            </p>
            <p className="text-[12px] text-[#34C759] font-medium mt-0.5">
              {wishlist.length} Saved Items • {orders.length} Orders
            </p>
          </div>
        </div>

        {/* Order History -> Navigates to Standalone OrderDetail */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Order History ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <div className="bg-white rounded-[22px] p-6 text-center border border-black/[0.04] space-y-2">
              <PackageCheck className="w-7 h-7 text-[#8E8E93] mx-auto" />
              <p className="text-[14px] font-semibold text-[#1C1C1E]">
                No orders yet
              </p>
              <p className="text-[12px] text-[#8E8E93]">
                Checkout products from the catalog to view order details here.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
              {orders.map((ord) => (
                <button
                  key={ord.id}
                  onClick={() => openOrderDetail(ord.id)}
                  className="w-full text-left p-4 flex items-center justify-between active:bg-[#F2F2F7] transition-colors"
                >
                  <div className="space-y-1 min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold text-[#1C1C1E]">
                        {ord.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#007AFF]/15 text-[#007AFF]">
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#3A3A3C] truncate">
                      {ord.items.map((i) => i.title).join(', ')}
                    </p>
                    <p className="text-[12px] text-[#8E8E93]">
                      {ord.date} • {formatMYR(ord.total)}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#C7C7CC] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Settings & Mapping Schema Inspection */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Settings & System
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            <div className="p-3.5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#007AFF] text-white flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-[#1C1C1E]">
                  Shipping Address
                </p>
                <p className="text-[12px] text-[#8E8E93] truncate">
                  {shippingForm.address}, {shippingForm.city}
                </p>
              </div>
            </div>

            <button
              onClick={() =>
                setActiveModal({
                  title: 'Active Product Mapping Schema',
                  subtitle: 'Validated API Object Structure',
                  content: `A total of ${mappedProducts.length} product groups are mapped into Product_Information, Product_Status, Product_Link, Product_Labels, and Variants[].`
                })
              }
              className="w-full p-3.5 flex items-center gap-3 text-left active:bg-[#F2F2F7]"
            >
              <div className="w-8 h-8 rounded-lg bg-[#34C759] text-white flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-[#1C1C1E]">
                  Inspect API Mapping Data
                </p>
                <p className="text-[12px] text-[#8E8E93]">
                  View mapped JSON structure status
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
            </button>

            <button
              onClick={() =>
                setActiveDialog({
                  title: 'Resync Catalog?',
                  message:
                    'The app will fetch the latest product list from the Supabase server.',
                  confirmLabel: 'Sync Now',
                  destructive: false,
                  onConfirm: () => {
                    fetchProductsFromAPI();
                    showToast('Catalog updated from server');
                  }
                })
              }
              className="w-full p-3.5 flex items-center gap-3 text-left active:bg-[#F2F2F7]"
            >
              <div className="w-8 h-8 rounded-lg bg-[#5856D6] text-white flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-[#1C1C1E]">
                  Refresh Product Endpoint
                </p>
                <p className="text-[12px] text-[#8E8E93]">
                  trx-products Supabase Edge Function
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // RENDER: STANDALONE PAGES (ProductDetail, Cart, Checkout, OrderDetail)
  // ==========================================================================

  const renderProductDetailPage = () => {
    if (!selectedProduct) return null;

    const info = selectedProduct.Product_Information;
    const status = selectedProduct.Product_Status;
    const linkObj = selectedProduct.Product_Link;
    const labels = selectedProduct.Product_Labels;
    const variants = selectedProduct.Variants;

    const currentVariant = variants[selectedVariantIdx] || variants[0];
    const galleryImages = [
      currentVariant.image_link,
      ...(currentVariant.additional_image_link || [])
    ];
    const activeImage = galleryImages[selectedImageIdx] || galleryImages[0];
    const isAvailable = status.availability?.toLowerCase() === 'in stock';

    const activeCustomLabels = Object.values(labels).filter(Boolean);

    return (
      <div className="pb-8 space-y-5">
        {/* Product Image Gallery */}
        {/* //wadahgambar */}
        <div className="relative w-full aspect-square bg-white overflow-hidden border-b border-black/[0.04] flex items-center justify-center">
          <img
            src={activeImage}
            alt={info.title}
            onError={(e) => handleImageFallback(e, info.title)}
            className="w-full h-full aspect-square object-cover"
          />

          <div className="absolute top-3.5 left-3.5 flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold backdrop-blur-md ${
                isAvailable
                  ? 'bg-black/65 text-white'
                  : 'bg-[#FF3B30] text-white'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isAvailable ? 'bg-[#34C759]' : 'bg-white'
                }`}
              />
              {status.availability} ({status.quantity_to_sell_on_facebook})
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/85 backdrop-blur-md text-[#1C1C1E] uppercase">
              {status.condition}
            </span>
          </div>

          {galleryImages.length > 1 && (
            <div className="absolute bottom-3 flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full">
              {galleryImages.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImageIdx(i)}
                  className={`h-2 rounded-full transition-all ${
                    selectedImageIdx === i ? 'w-5 bg-white' : 'w-2 bg-white/50'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Title, Brand & Price */}
        <div className="px-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-[#007AFF]">
              {info.brand} • {extractShortCategory(info.product_type)}
            </span>
            <span className="text-[11px] font-mono text-[#8E8E93]">
              ID: {currentVariant.id}
            </span>
          </div>

          <h1 className="text-[24px] font-bold text-[#1C1C1E] leading-tight tracking-tight">
            {info.title}
          </h1>

          <div className="flex items-baseline gap-2.5 pt-0.5">
            {renderPriceBadge(
              currentVariant.sale_price ?? currentVariant.price,
              'text-[26px] font-extrabold text-[#1C1C1E]'
            )}
            {currentVariant.sale_price && (
              <>
                <span className="text-[16px] text-[#8E8E93] line-through">
                  {formatCompactMYR(currentVariant.price)}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[12px] font-bold bg-[#34C759]/15 text-[#248A3D]">
                  Save{' '}
                  {formatCompactMYR(
                    currentVariant.price - currentVariant.sale_price
                  )}
                </span>
              </>
            )}
          </div>

          {activeCustomLabels.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeCustomLabels.map((lbl, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#007AFF]/10 text-[#007AFF]"
                >
                  {lbl}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Variants Selector (Color & Size from Variants[]) */}
        <div className="px-4">
          <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#8E8E93]">
                Available Variants ({variants.length})
              </span>
              <span className="text-[13px] font-semibold text-[#1C1C1E]">
                {currentVariant.color} • {currentVariant.size}
              </span>
            </div>

            <div className="flex flex-row items-stretch gap-2.5 overflow-x-auto ios-scroll-area pb-0.5">
              {variants.map((v, idx) => {
                const isSelected = idx === selectedVariantIdx;
                return (
                  <button
                    key={v.id || idx}
                    onClick={() => {
                      setSelectedVariantIdx(idx);
                      setSelectedImageIdx(0);
                    }}
                    className={`shrink-0 min-w-[154px] p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all ${
                      isSelected
                        ? 'bg-[#007AFF]/8 border-[#007AFF]'
                        : 'bg-[#F2F2F7] border-transparent'
                    }`}
                  >
                    {/* //wadahgambar */}
                    <div className="relative w-12 h-12 aspect-square rounded-xl overflow-hidden bg-white border border-black/[0.06] shrink-0">
                      <img
                        src={v.image_link}
                        alt={`${info.title} - ${v.color}`}
                        onError={(e) =>
                          handleImageFallback(e, `${v.color} ${v.size}`)
                        }
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: resolveColorHex(v.color) }}
                        />
                        <p className="text-[13px] font-semibold text-[#1C1C1E] truncate">
                          {v.color}
                        </p>
                      </div>
                      <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                        {v.size} •{' '}
                        {formatCompactMYR(v.sale_price ?? v.price)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Description & Metadata Mapping Structure */}
        <div className="px-4 space-y-3">
          <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#1C1C1E]">
                Description
              </h3>
              <button
                onClick={() => setActiveBottomSheet('productSpecs')}
                className="text-[12px] font-semibold text-[#007AFF]"
              >
                Attribute Details
              </button>
            </div>
            <p className="text-[14px] text-[#3A3A3C] leading-relaxed">
              {info.description}
            </p>
            {linkObj.link && (
              <a
                href={linkObj.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#007AFF] pt-1"
              >
                Official Product Link <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderCartPage = () => {
    if (cart.length === 0) {
      return (
        <div className="px-6 pt-16 pb-10 text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-white shadow-xs flex items-center justify-center mx-auto">
            <ShoppingBag className="w-9 h-9 text-[#8E8E93]" />
          </div>
          <h2 className="text-[20px] font-bold text-[#1C1C1E]">
            Your Cart is Empty
          </h2>
          <p className="text-[14px] text-[#8E8E93] max-w-[260px] mx-auto">
            Select products from the API catalog to start shopping.
          </p>
          <button
            onClick={() => switchMainTab('shop')}
            className="px-6 py-3 rounded-full bg-[#007AFF] text-white text-[15px] font-semibold shadow-xs active:scale-95 transition-transform"
          >
            Browse Catalog
          </button>
        </div>
      );
    }

    return (
      <div className="px-4 pt-3 pb-8 space-y-5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93]">
            Item List ({cartCount})
          </span>
          <button
            onClick={() =>
              setActiveDialog({
                title: 'Clear Shopping Cart?',
                message: 'All items in your shopping cart will be removed.',
                confirmLabel: 'Clear All',
                destructive: true,
                onConfirm: () => {
                  setCart([]);
                  showToast('Shopping cart cleared');
                }
              })
            }
            className="text-[13px] font-semibold text-[#FF3B30] flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All
          </button>
        </div>

        {/* Cart Items List */}
        <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
          {cart.map((item) => (
            <div key={item.key} className="p-3.5 flex items-center gap-3">
              {/* //wadahgambar */}
              <div className="w-16 h-16 aspect-square rounded-2xl overflow-hidden bg-[#F2F2F7] shrink-0">
                <img
                  src={item.image}
                  alt={item.title}
                  onError={(e) => handleImageFallback(e, item.title)}
                  className="w-full h-full aspect-square object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-[#007AFF]">
                  {item.brand}
                </p>
                <h4 className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                  {item.title}
                </h4>
                <p className="text-[12px] text-[#8E8E93]">
                  {item.color} • {item.size}
                </p>
                <p className="text-[14px] font-bold text-[#1C1C1E] mt-0.5">
                  {formatMYR(item.unitPrice * item.quantity)}
                </p>
              </div>

              <div className="flex items-center bg-[#F2F2F7] rounded-full p-1 border border-black/[0.04]">
                <button
                  onClick={() => updateCartQty(item.key, -1)}
                  className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90"
                  aria-label="Decrease"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-7 text-center text-[13px] font-bold text-[#1C1C1E]">
                  {item.quantity}
                </span>
                <button
                  onClick={() => updateCartQty(item.key, 1)}
                  className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90"
                  aria-label="Increase"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary Estimate */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2">
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Subtotal ({cartCount} items)</span>
            <span className="font-semibold text-[#1C1C1E]">
              {formatMYR(cartSubtotal)}
            </span>
          </div>
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Estimated Shipping</span>
            <span className="font-semibold text-[#34C759]">
              {shippingFee === 0 ? 'FREE' : formatMYR(shippingFee)}
            </span>
          </div>
          <div className="pt-2 border-t border-[#E5E5EA] flex justify-between items-baseline">
            <span className="text-[15px] font-bold text-[#1C1C1E]">
              Estimated Total
            </span>
            {renderPriceBadge(
              cartSubtotal + shippingFee,
              'text-[20px] font-extrabold text-[#1C1C1E]'
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderCheckoutPage = () => {
    return (
      <div className="px-4 pt-3 pb-8 space-y-5">
        {/* Order Summary */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Order Summary ({cartCount} Items)
          </h3>
          <div className="bg-white rounded-[22px] p-3.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2.5">
            {cart.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between text-[13px]"
              >
                <span className="text-[#1C1C1E] font-medium truncate pr-2">
                  {item.quantity}x {item.title} ({item.color})
                </span>
                <span className="font-bold text-[#1C1C1E] shrink-0">
                  {formatMYR(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Shipping Form */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Shipping Address
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            <div className="px-4 py-2.5 flex items-center justify-between gap-3">
              <label className="text-[13px] font-medium text-[#8E8E93] w-20">
                Recipient
              </label>
              <input
                type="text"
                value={shippingForm.fullName}
                onChange={(e) =>
                  setShippingForm({ ...shippingForm, fullName: e.target.value })
                }
                className="flex-1 text-right text-[14px] font-medium text-[#1C1C1E] focus:outline-none bg-transparent"
              />
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-3">
              <label className="text-[13px] font-medium text-[#8E8E93] w-20">
                Address
              </label>
              <input
                type="text"
                value={shippingForm.address}
                onChange={(e) =>
                  setShippingForm({ ...shippingForm, address: e.target.value })
                }
                className="flex-1 text-right text-[14px] font-medium text-[#1C1C1E] focus:outline-none bg-transparent"
              />
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-3">
              <label className="text-[13px] font-medium text-[#8E8E93] w-20">
                City / Post
              </label>
              <input
                type="text"
                value={shippingForm.city}
                onChange={(e) =>
                  setShippingForm({ ...shippingForm, city: e.target.value })
                }
                className="flex-1 text-right text-[14px] font-medium text-[#1C1C1E] focus:outline-none bg-transparent"
              />
            </div>
          </div>
        </div>

        {/* Payment Method */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Payment Method
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            {[
              {
                id: 'apple_pay',
                title: 'Apple Pay',
                sub: 'Instant biometric authentication •••• 4821'
              },
              {
                id: 'card',
                title: 'Credit / Debit Card',
                sub: 'Visa / Mastercard •••• 8834'
              },
              {
                id: 'va',
                title: 'Instant Virtual Account',
                sub: 'Automated 24/7 verification'
              }
            ].map((m) => {
              const selected = paymentMethod === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setPaymentMethod(m.id)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left active:bg-[#F2F2F7]"
                >
                  <div>
                    <p className="text-[15px] font-semibold text-[#1C1C1E]">
                      {m.title}
                    </p>
                    <p className="text-[12px] text-[#8E8E93]">{m.sub}</p>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                      selected
                        ? 'bg-[#007AFF] border-[#007AFF] text-white'
                        : 'border-[#C7C7CC]'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Billing Breakdown */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2">
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Subtotal</span>
            <span className="text-[#1C1C1E] font-medium">
              {formatMYR(cartSubtotal)}
            </span>
          </div>
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Shipping</span>
            <span className="text-[#34C759] font-semibold">
              {shippingFee === 0 ? 'FREE' : formatMYR(shippingFee)}
            </span>
          </div>
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Tax (11%)</span>
            <span className="text-[#1C1C1E] font-medium">
              {formatMYR(taxAmount)}
            </span>
          </div>
          <div className="pt-2.5 border-t border-[#E5E5EA] flex justify-between items-baseline">
            <span className="text-[16px] font-bold text-[#1C1C1E]">
              Total Due
            </span>
            {renderPriceBadge(
              cartTotal,
              'text-[20px] font-extrabold text-[#1C1C1E]'
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#8E8E93]">
          <ShieldCheck className="w-4 h-4 text-[#34C759]" />
          <span>End-to-end encrypted checkout</span>
        </div>
      </div>
    );
  };

  const renderOrderDetailPage = () => {
    if (!selectedOrder) return null;

    return (
      <div className="px-4 pt-3 pb-8 space-y-5">
        {/* Status Banner */}
        <div className="bg-white rounded-[24px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[12px] text-[#8E8E93]">
                Date: {selectedOrder.date}
              </span>
              <h2 className="text-[20px] font-bold text-[#1C1C1E]">
                {selectedOrder.id}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full text-[12px] font-bold bg-[#007AFF]/15 text-[#007AFF]">
              {selectedOrder.status}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[12px] text-[#3A3A3C] bg-[#F2F2F7] px-3 py-2 rounded-xl">
            <Truck className="w-4 h-4 text-[#007AFF] shrink-0" />
            <span className="truncate">{selectedOrder.shippingAddress}</span>
          </div>
        </div>

        {/* Timeline */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Shipment Status
          </h3>
          <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-4">
            {selectedOrder.timeline.map((step, idx) => {
              const isLast = idx === selectedOrder.timeline.length - 1;
              return (
                <div key={step.title} className="relative flex gap-3.5">
                  {!isLast && (
                    <div
                      className={`absolute left-[11px] top-6 bottom-[-16px] w-[2px] ${
                        step.done ? 'bg-[#34C759]' : 'bg-[#E5E5EA]'
                      }`}
                    />
                  )}
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 z-10 ${
                      step.done
                        ? 'bg-[#34C759] text-white'
                        : 'bg-[#F2F2F7] border-2 border-[#C7C7CC] text-[#8E8E93]'
                    }`}
                  >
                    {step.done ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                  </div>
                  <div>
                    <p
                      className={`text-[14px] font-semibold ${
                        step.done ? 'text-[#1C1C1E]' : 'text-[#8E8E93]'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p className="text-[12px] text-[#8E8E93]">{step.time}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Items Purchased */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Purchased Items
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            {selectedOrder.items.map((item, idx) => (
              <div key={idx} className="p-3.5 flex items-center gap-3">
                {/* //wadahgambar */}
                <div className="w-14 h-14 aspect-square rounded-2xl overflow-hidden bg-[#F2F2F7] shrink-0">
                  <img
                    src={item.image}
                    alt={item.title}
                    onError={(e) => handleImageFallback(e, item.title)}
                    className="w-full h-full aspect-square object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                    {item.title}
                  </h4>
                  <p className="text-[12px] text-[#8E8E93]">
                    {item.color} • {item.size} • Qty {item.quantity}
                  </p>
                </div>
                <span className="text-[14px] font-bold text-[#1C1C1E]">
                  {formatMYR(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Digital Receipt */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2 text-[13px]">
          <div className="flex justify-between">
            <span className="text-[#8E8E93]">Payment</span>
            <span className="font-semibold text-[#1C1C1E]">
              {selectedOrder.paymentMethod}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E8E93]">Subtotal</span>
            <span className="text-[#1C1C1E]">
              {formatMYR(selectedOrder.subtotal)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E8E93]">Tax</span>
            <span className="text-[#1C1C1E]">
              {formatMYR(selectedOrder.tax)}
            </span>
          </div>
          <div className="pt-2 border-t border-[#E5E5EA] flex justify-between items-baseline">
            <span className="text-[15px] font-bold text-[#1C1C1E]">
              Total Paid
            </span>
            {renderPriceBadge(
              selectedOrder.total,
              'text-[18px] font-extrabold text-[#1C1C1E]'
            )}
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // RENDER: OVERLAYS SYSTEM
  // (Modal, BottomSheet, Drawer, Dialog, Popover, Tooltip, Toast, Loading)
  // ==========================================================================

  const renderOverlays = () => {
    return (
      <>
        {/* 1. TOAST */}
        {toast && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[70] pointer-events-none">
            <div className="flex items-center gap-2 bg-[#1C1C1E]/95 text-white backdrop-blur-xl px-4 py-2.5 rounded-full shadow-lg border border-white/10 whitespace-nowrap">
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-[#FF3B30] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0" />
              )}
              <span className="text-[13px] font-semibold tracking-tight">
                {toast.message}
              </span>
            </div>
          </div>
        )}

        {/* 2. TOOLTIP */}
        {activeTooltip && (
          <div
            onClick={() => setActiveTooltip(null)}
            className="absolute top-28 left-1/2 -translate-x-1/2 z-[65] max-w-[85%] bg-[#1C1C1E] text-white text-[12px] font-medium px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2 cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-[#5AC8FA] shrink-0" />
            <span>{activeTooltip}</span>
          </div>
        )}

        {/* 3. POPOVER */}
        {isPopoverOpen && (
          <div
            onClick={() => setIsPopoverOpen(false)}
            className="absolute inset-0 z-[55]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-14 left-4 w-56 bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.15)] border border-black/[0.08] overflow-hidden divide-y divide-[#E5E5EA]/70"
            >
              <button
                onClick={() => {
                  setIsPopoverOpen(false);
                  setIsDrawerOpen(true);
                }}
                className="w-full px-4 py-3 text-left text-[14px] font-medium text-[#1C1C1E] flex items-center justify-between active:bg-[#F2F2F7]"
              >
                <span>Open Drawer Menu</span>
                <Menu className="w-4 h-4 text-[#8E8E93]" />
              </button>
              <button
                onClick={() => {
                  setIsPopoverOpen(false);
                  fetchProductsFromAPI();
                }}
                className="w-full px-4 py-3 text-left text-[14px] font-medium text-[#1C1C1E] flex items-center justify-between active:bg-[#F2F2F7]"
              >
                <span>Sync Catalog</span>
                <RotateCcw className="w-4 h-4 text-[#007AFF]" />
              </button>
              <button
                onClick={() => {
                  setIsPopoverOpen(false);
                  setActiveModal({
                    title: 'iOS Storefront UI Kit',
                    subtitle: 'Production Release',
                    content:
                      'Mobile-first online store app with a flex-column shell, max-width 500px, and direct mapping from the trx-products endpoint.'
                  });
                }}
                className="w-full px-4 py-3 text-left text-[14px] font-medium text-[#1C1C1E] flex items-center justify-between active:bg-[#F2F2F7]"
              >
                <span>About App</span>
                <Info className="w-4 h-4 text-[#8E8E93]" />
              </button>
            </div>
          </div>
        )}

        {/* 4. DRAWER */}
        {isDrawerOpen && (
          <div
            onClick={() => setIsDrawerOpen(false)}
            className="absolute inset-0 z-[60] bg-black/35 backdrop-blur-[2px] flex"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-[78%] max-w-[320px] h-full bg-[#F2F2F7] shadow-2xl flex flex-col justify-between p-5"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#1C1C1E] text-white flex items-center justify-center font-bold text-[15px]">
                      iS
                    </div>
                    <span className="text-[17px] font-bold text-[#1C1C1E]">
                      iStore Menu
                    </span>
                  </div>
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="w-8 h-8 rounded-full bg-[#E5E5EA] flex items-center justify-center text-[#1C1C1E]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-white rounded-2xl overflow-hidden divide-y divide-[#E5E5EA]/70 border border-black/[0.04]">
                  {[
                    { label: 'Home', action: () => switchMainTab('home') },
                    {
                      label: 'Product Catalog',
                      action: () => switchMainTab('shop')
                    },
                    {
                      label: 'Shopping Cart',
                      action: () => openCartPage()
                    },
                    {
                      label: 'Account & Orders',
                      action: () => switchMainTab('profile')
                    }
                  ].map((nav) => (
                    <button
                      key={nav.label}
                      onClick={() => {
                        setIsDrawerOpen(false);
                        nav.action();
                      }}
                      className="w-full px-4 py-3.5 text-left text-[15px] font-semibold text-[#1C1C1E] flex items-center justify-between active:bg-[#F2F2F7]"
                    >
                      <span>{nav.label}</span>
                      <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-[12px] text-[#8E8E93]">
                Endpoint: trx-products (Live)
              </div>
            </div>
          </div>
        )}

        {/* 5. BOTTOM SHEET */}
        {activeBottomSheet && (
          <div
            onClick={() => setActiveBottomSheet(null)}
            className="absolute inset-0 z-[60] bg-black/35 backdrop-blur-[2px] flex items-end"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full bg-[#F2F2F7] rounded-t-[28px] p-5 pb-8 shadow-2xl space-y-4 max-h-[80%] overflow-y-auto ios-scroll-area"
            >
              <div className="w-10 h-1.5 rounded-full bg-[#C7C7CC] mx-auto -mt-1 mb-2" />

              {activeBottomSheet === 'filters' && (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[18px] font-bold text-[#1C1C1E]">
                      Filter & Sort
                    </h3>
                    <button
                      onClick={() => {
                        setSelectedBrand('All');
                        setSortBy('featured');
                      }}
                      className="text-[14px] font-semibold text-[#007AFF]"
                    >
                      Reset
                    </button>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-[#8E8E93]">
                      Sort by Price
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'featured', label: 'Default' },
                        { id: 'price_asc', label: 'Lowest' },
                        { id: 'price_desc', label: 'Highest' }
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => setSortBy(opt.id)}
                          className={`py-2.5 rounded-xl text-[13px] font-semibold border ${
                            sortBy === opt.id
                              ? 'bg-[#007AFF] text-white border-[#007AFF]'
                              : 'bg-white text-[#1C1C1E] border-black/[0.05]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-[#8E8E93]">
                      Filter by Brand
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {brands.map((b) => (
                        <button
                          key={b}
                          onClick={() => setSelectedBrand(b)}
                          className={`px-3.5 py-2 rounded-full text-[13px] font-semibold ${
                            selectedBrand === b
                              ? 'bg-[#1C1C1E] text-white'
                              : 'bg-white text-[#1C1C1E]'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => setActiveBottomSheet(null)}
                    className="w-full py-3.5 rounded-full bg-[#007AFF] text-white text-[15px] font-bold mt-2"
                  >
                    Apply Filters
                  </button>
                </>
              )}

              {activeBottomSheet === 'notifications' && (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[18px] font-bold text-[#1C1C1E]">
                      Notifications
                    </h3>
                    <button
                      onClick={() =>
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, unread: false }))
                        )
                      }
                      className="text-[13px] font-semibold text-[#007AFF]"
                    >
                      Mark All Read
                    </button>
                  </div>
                  <div className="bg-white rounded-2xl overflow-hidden divide-y divide-[#E5E5EA]/70">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[14px] font-bold text-[#1C1C1E]">
                            {n.title}
                          </span>
                          <span className="text-[11px] text-[#8E8E93]">
                            {n.time}
                          </span>
                        </div>
                        <p className="text-[13px] text-[#3A3A3C]">{n.body}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activeBottomSheet === 'productSpecs' && selectedProduct && (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[18px] font-bold text-[#1C1C1E]">
                      Product Schema Attributes
                    </h3>
                    <button
                      onClick={() => setActiveBottomSheet(null)}
                      className="w-8 h-8 rounded-full bg-[#E5E5EA] flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="bg-white rounded-2xl overflow-hidden divide-y divide-[#E5E5EA]/70 text-[13px]">
                    <div className="p-3.5 flex justify-between">
                      <span className="text-[#8E8E93]">Group ID</span>
                      <span className="font-semibold text-[#1C1C1E]">
                        {selectedProduct.Product_Information.item_group_id}
                      </span>
                    </div>
                    <div className="p-3.5 flex justify-between">
                      <span className="text-[#8E8E93]">Brand</span>
                      <span className="font-semibold text-[#1C1C1E]">
                        {selectedProduct.Product_Information.brand}
                      </span>
                    </div>
                    <div className="p-3.5 flex justify-between">
                      <span className="text-[#8E8E93]">Product Type</span>
                      <span className="font-semibold text-[#1C1C1E]">
                        {selectedProduct.Product_Information.product_type}
                      </span>
                    </div>
                    <div className="p-3.5 flex justify-between">
                      <span className="text-[#8E8E93]">Availability</span>
                      <span className="font-semibold text-[#34C759]">
                        {selectedProduct.Product_Status.availability}
                      </span>
                    </div>
                    <div className="p-3.5 flex justify-between">
                      <span className="text-[#8E8E93]">Stock Qty</span>
                      <span className="font-semibold text-[#1C1C1E]">
                        {
                          selectedProduct.Product_Status
                            .quantity_to_sell_on_facebook
                        }{' '}
                        units
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* 6. MODAL */}
        {activeModal && (
          <div
            onClick={() => setActiveModal(null)}
            className="absolute inset-0 z-[62] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-5"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] bg-white rounded-[26px] p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#007AFF]">
                    {activeModal.subtitle}
                  </p>
                  <h3 className="text-[18px] font-bold text-[#1C1C1E]">
                    {activeModal.title}
                  </h3>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="w-8 h-8 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#1C1C1E]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[14px] text-[#3A3A3C] leading-relaxed">
                {activeModal.content}
              </p>
              <button
                onClick={() => setActiveModal(null)}
                className="w-full py-3 rounded-full bg-[#1C1C1E] text-white text-[14px] font-bold mt-2"
              >
                Got It
              </button>
            </div>
          </div>
        )}

        {/* 7. DIALOG */}
        {activeDialog && (
          <div
            onClick={() => setActiveDialog(null)}
            className="absolute inset-0 z-[65] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[300px] bg-white/95 backdrop-blur-xl rounded-[22px] overflow-hidden shadow-2xl text-center"
            >
              <div className="p-5 space-y-1.5">
                <h3 className="text-[17px] font-bold text-[#1C1C1E]">
                  {activeDialog.title}
                </h3>
                <p className="text-[13px] text-[#3A3A3C] leading-snug">
                  {activeDialog.message}
                </p>
              </div>
              <div className="grid grid-cols-2 border-t border-[#E5E5EA]">
                <button
                  onClick={() => setActiveDialog(null)}
                  className="py-3 text-[15px] font-medium text-[#007AFF] border-r border-[#E5E5EA] active:bg-[#F2F2F7]"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    const fn = activeDialog.onConfirm;
                    setActiveDialog(null);
                    if (fn) fn();
                  }}
                  className={`py-3 text-[15px] font-bold active:bg-[#F2F2F7] ${
                    activeDialog.destructive
                      ? 'text-[#FF3B30]'
                      : 'text-[#007AFF]'
                  }`}
                >
                  {activeDialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 8. LOADING OVERLAY */}
        {globalLoadingOverlay && (
          <div className="absolute inset-0 z-[80] bg-black/35 backdrop-blur-xs flex items-center justify-center">
            <div className="bg-white/95 backdrop-blur-xl px-6 py-5 rounded-3xl shadow-xl flex flex-col items-center gap-2.5">
              <Loader2 className="w-8 h-8 text-[#007AFF] animate-spin" />
              <span className="text-[14px] font-semibold text-[#1C1C1E]">
                Processing Order...
              </span>
            </div>
          </div>
        )}
      </>
    );
  };

  // ==========================================================================
  // ROOT VIEWPORT & EXACT TREE STRUCTURE
  // ==========================================================================

  const getStandaloneHeaderTitle = () => {
    switch (standalonePage) {
      case 'productDetail':
        return selectedProduct?.Product_Information.brand || 'Product Detail';
      case 'cart':
        return 'Cart';
      case 'checkout':
        return 'Checkout';
      case 'orderDetail':
        return 'Order Detail';
      default:
        return '';
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        :root {
          --ios-font: "SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Inter", system-ui, sans-serif;
        }
        html, body, #root, #root * {
          font-family: var(--ios-font);
          font-variant-numeric: tabular-nums;
        }
        html, body, #root {
          height: 100%;
          width: 100%;
          margin: 0;
          padding: 0;
          overflow: hidden;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }
        .ios-scroll-area {
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .ios-scroll-area::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      {/* Outer Desktop/Mobile Centering Frame */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100%',
          width: '100%',
          backgroundColor: '#E5E5EA'
        }}
      >
        {/* Root: flex column, tinggi 100%, lebar 100%, max lebar 500px, overflow hidden */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            width: '100%',
            maxWidth: '500px',
            overflow: 'hidden',
            backgroundColor: '#F2F2F7'
          }}
          className="relative sm:border-x sm:border-black/10 sm:shadow-[0_20px_60px_rgba(0,0,0,0.14)]"
        >
          {/* ================================================================
              BRANCH 1: App (Header [Logo, Notification, Cart] -> MainContent -> BottomNav)
             ================================================================ */}
          {shellMode === 'app' && (
            <>
              {/* Header: Logo, Notification, Cart */}
              <header className="h-[64px] shrink-0 z-30 bg-[#F2F2F7]/88 backdrop-blur-xl border-b border-black/[0.06] px-4 flex items-center justify-between">
                {/* Logo */}
                <button
                  onClick={() => setIsPopoverOpen(!isPopoverOpen)}
                  className="flex items-center gap-2.5 active:opacity-75 transition-opacity"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#1C1C1E] text-white flex items-center justify-center font-extrabold text-[15px] shadow-2xs">
                    iS
                  </div>
                  <div className="text-left">
                    <span className="block text-[17px] font-extrabold text-[#1C1C1E] tracking-tight leading-none">
                      iStore
                    </span>
                    <span className="block text-[10px] font-semibold text-[#8E8E93] mt-0.5">
                      {activeTab === 'home'
                        ? 'Home'
                        : activeTab === 'shop'
                        ? 'Shop'
                        : 'Profile'}
                    </span>
                  </div>
                </button>

                {/* Notification & Cart */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveBottomSheet('notifications')}
                    className="relative w-10 h-10 rounded-full bg-white border border-black/[0.05] flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90 transition-transform"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#FF3B30]" />
                    )}
                  </button>

                  <button
                    onClick={openCartPage}
                    className="relative w-10 h-10 rounded-full bg-white border border-black/[0.05] flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90 transition-transform"
                    aria-label="Shopping Cart"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {cartCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-[#007AFF] text-white text-[11px] font-bold flex items-center justify-center">
                        {cartCount}
                      </span>
                    )}
                  </button>
                </div>
              </header>

              {/* MainContent: flex-1, scrollable */}
              <main
                className="ios-scroll-area"
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  overflowX: 'hidden'
                }}
              >
                {activeTab === 'home' && renderHomePage()}
                {activeTab === 'shop' && renderShopPage()}
                {activeTab === 'profile' && renderProfilePage()}
              </main>

              {/* BottomNav: Home, Shop, Profile */}
              <nav className="h-[72px] shrink-0 bg-white/90 backdrop-blur-xl border-t border-black/[0.08] px-6 flex items-center justify-center z-30">
                <div className="w-full flex items-center justify-around">
                  {[
                    { id: 'home', label: 'Home', icon: Home },
                    { id: 'shop', label: 'Shop', icon: Search },
                    { id: 'profile', label: 'Profile', icon: User }
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => switchMainTab(tab.id)}
                        className="flex flex-col items-center justify-center gap-0.5 min-w-[68px] py-1 active:opacity-70"
                      >
                        <Icon
                          className={`w-6 h-6 ${
                            active
                              ? 'text-[#007AFF] stroke-[2.3]'
                              : 'text-[#8E8E93] stroke-[1.9]'
                          }`}
                        />
                        <span
                          className={`text-[10px] font-semibold ${
                            active ? 'text-[#007AFF]' : 'text-[#8E8E93]'
                          }`}
                        >
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </nav>
            </>
          )}

          {/* ================================================================
              BRANCH 2: Standalone (Header [Back, Cart] -> MainContent -> BottomAction)
             ================================================================ */}
          {shellMode === 'standalone' && (
            <>
              {/* Header: Back & Cart */}
              <header className="h-[64px] shrink-0 z-30 bg-[#F2F2F7]/88 backdrop-blur-xl border-b border-black/[0.06] px-3 flex items-center justify-between">
                <button
                  onClick={handleBack}
                  className="flex items-center gap-0.5 text-[#007AFF] text-[16px] font-medium py-1 pr-2 active:opacity-60"
                >
                  <ChevronLeft className="w-6 h-6 -ml-1 stroke-[2.3]" />
                  <span>Back</span>
                </button>

                <h2 className="text-[16px] font-bold text-[#1C1C1E] tracking-tight truncate max-w-[52%]">
                  {getStandaloneHeaderTitle()}
                </h2>

                <button
                  onClick={openCartPage}
                  className="relative w-9 h-9 rounded-full bg-white border border-black/[0.05] flex items-center justify-center text-[#1C1C1E] active:scale-90 transition-transform"
                  aria-label="Cart"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {cartCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#007AFF] text-white text-[10px] font-bold flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </button>
              </header>

              {/* MainContent: flex-1, scrollable */}
              <main
                className="ios-scroll-area"
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  overflowX: 'hidden'
                }}
              >
                {standalonePage === 'productDetail' && renderProductDetailPage()}
                {standalonePage === 'cart' && renderCartPage()}
                {standalonePage === 'checkout' && renderCheckoutPage()}
                {standalonePage === 'orderDetail' && renderOrderDetailPage()}
              </main>

              {/* BottomAction */}
              {!(standalonePage === 'cart' && cart.length === 0) && (
                <footer className="h-[72px] shrink-0 bg-white/90 backdrop-blur-xl border-t border-black/[0.08] px-4 flex items-center z-30">
                  {standalonePage === 'productDetail' && selectedProduct && (
                    <button
                      onClick={() =>
                        handleAddToCart(
                          selectedProduct,
                          selectedProduct.Variants[selectedVariantIdx] ||
                            selectedProduct.Variants[0]
                        )
                      }
                      disabled={
                        selectedProduct.Product_Status.availability?.toLowerCase() !==
                        'in stock'
                      }
                      className="w-full h-[46px] px-6 rounded-full bg-[#007AFF] text-white text-[16px] font-bold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(0,122,255,0.32)] active:scale-[0.98] transition-transform disabled:bg-[#E5E5EA] disabled:text-[#8E8E93] disabled:shadow-none"
                    >
                      <ShoppingBag className="w-4 h-4 stroke-[2.3]" />
                      <span>
                        Add to Cart •{' '}
                        {formatCompactMYR(
                          (
                            selectedProduct.Variants[selectedVariantIdx] ||
                            selectedProduct.Variants[0]
                          )?.sale_price ??
                            (
                              selectedProduct.Variants[selectedVariantIdx] ||
                              selectedProduct.Variants[0]
                            )?.price
                        )}
                      </span>
                    </button>
                  )}

                  {standalonePage === 'cart' && cart.length > 0 && (
                    <button
                      onClick={openCheckoutPage}
                      className="w-full h-[46px] px-6 rounded-full bg-[#007AFF] text-white text-[16px] font-bold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(0,122,255,0.32)] active:scale-[0.98] transition-transform"
                    >
                      <span>
                        Proceed to Checkout • {formatMYR(cartSubtotal)}
                      </span>
                    </button>
                  )}

                  {standalonePage === 'checkout' && (
                    <button
                      onClick={handlePlaceOrder}
                      disabled={cart.length === 0}
                      className="w-full h-[46px] px-6 rounded-full bg-[#1C1C1E] text-white text-[16px] font-bold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.2)] active:scale-[0.98] transition-transform disabled:opacity-50"
                    >
                      <span className="inline-flex items-baseline gap-1">
                        <span>Pay Now •</span>
                        {renderPriceBadge(cartTotal, 'text-[16px] font-bold')}
                      </span>
                    </button>
                  )}

                  {standalonePage === 'orderDetail' && selectedOrder && (
                    <div className="w-full flex items-center gap-2.5">
                      <button
                        onClick={() =>
                          setActiveModal({
                            title: 'Order Support',
                            subtitle: selectedOrder.id,
                            content:
                              'Our support team is ready to assist you with shipment tracking or returns for this order.'
                          })
                        }
                        className="flex-1 h-[46px] px-4 rounded-full bg-[#E5E5EA] text-[#1C1C1E] text-[15px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                      >
                        <HelpCircle className="w-4 h-4" />
                        <span>Support</span>
                      </button>
                      <button
                        onClick={() => handleReorder(selectedOrder)}
                        className="flex-[1.5] h-[46px] px-5 rounded-full bg-[#007AFF] text-white text-[15px] font-bold flex items-center justify-center gap-1.5 shadow-[0_4px_14px_rgba(0,122,255,0.3)] active:scale-[0.98]"
                      >
                        <RotateCcw className="w-4 h-4 stroke-[2.3]" />
                        <span>Reorder</span>
                      </button>
                    </div>
                  )}
                </footer>
              )}
            </>
          )}

          {/* ================================================================
              BRANCH 3: Overlays
              (Modal, BottomSheet, Drawer, Dialog, Popover, Tooltip, Toast, Loading)
             ================================================================ */}
          {renderOverlays()}
        </div>
      </div>
    </>
  );
}

import React, { useState, useEffect, useMemo } from 'react';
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
  CreditCard,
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
  Menu
} from 'lucide-react';

// ============================================================================
// API ENDPOINT & STRICT DATA MAPPING ENGINE (NO MOCK PRODUCTS)
// ============================================================================

const PRODUCTS_API_URL =
  'https://axednjikcambzbkxyqpp.supabase.co/functions/v1/trx-products';

/**
 * Mengelompokkan & memetakan raw JSON dari API ke skema yang diminta:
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
    const groupKey = raw.item_group_id || raw.id;

    const variantEntry = {
      id: raw.id || '',
      color: raw.color || 'Default',
      size: raw.size || 'Standard',
      price: Number(raw.price) || 0,
      sale_price:
        raw.sale_price !== null && raw.sale_price !== undefined
          ? Number(raw.sale_price)
          : null,
      sale_price_effective_date: raw.sale_price_effective_date || null,
      image_link:
        raw.image_link ||
        `https://placehold.co/800x800/F2F2F7/1C1C1E?text=${encodeURIComponent(
          raw.title || 'Product'
        )}`,
      additional_image_link: Array.isArray(raw.additional_image_link)
        ? raw.additional_image_link
        : []
    };

    if (!groupedMap.has(groupKey)) {
      groupedMap.set(groupKey, {
        Product_Information: {
          item_group_id: groupKey,
          title: raw.title || 'Untitled Product',
          description: raw.description || 'No description available.',
          brand: raw.brand || 'Unbranded',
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
      existing.Variants.push(variantEntry);
    }
  });

  return Array.from(groupedMap.values());
}

/**
 * Helper untuk mengambil kategori ringkas dari string product_type (mis. "Electronics > Audio" -> "Audio")
 */
function extractShortCategory(productType) {
  if (!productType) return 'General';
  const parts = productType.split('>').map((s) => s.trim());
  return parts[parts.length - 1] || 'General';
}

/**
 * Helper warna swatch dari nama warna produk API
 */
function resolveColorHex(colorName) {
  const normalized = (colorName || '').toLowerCase();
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

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  // --------------------------------------------------------------------------
  // 1. LIVE API CATALOG STATE (NO MOCK PRODUCTS)
  // --------------------------------------------------------------------------
  const [mappedProducts, setMappedProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  const fetchProductsFromAPI = async () => {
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
        throw new Error(`HTTP ${response.status}: Gagal memuat katalog produk`);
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
    } catch (err) {
      setFetchError(err.message || 'Terjadi kesalahan saat mengambil data API.');
    } finally {
      setIsLoadingProducts(false);
    }
  };

  useEffect(() => {
    fetchProductsFromAPI();
  }, []);

  // --------------------------------------------------------------------------
  // 2. NAVIGATION TREE STATE (`App` vs `Standalone`)
  // --------------------------------------------------------------------------
  // shellMode: 'app' | 'standalone'
  // activeTab: 'home' | 'shop' | 'profile'
  // standalonePage: 'productDetail' | 'cart' | 'checkout' | 'orderDetail'
  const [shellMode, setShellMode] = useState('app');
  const [activeTab, setActiveTab] = useState('home');
  const [standalonePage, setStandalonePage] = useState(null);
  const [navHistory, setNavHistory] = useState([]);

  // Active Entity Selections
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  // --------------------------------------------------------------------------
  // 3. OVERLAYS SYSTEM STATE
  // (Modal, BottomSheet, Drawer, Dialog, Popover, Tooltip, Toast, Loading)
  // --------------------------------------------------------------------------
  const [activeModal, setActiveModal] = useState(null); // { title, subtitle, content }
  const [activeBottomSheet, setActiveBottomSheet] = useState(null); // 'filters' | 'notifications' | 'productSpecs'
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeDialog, setActiveDialog] = useState(null); // { title, message, confirmLabel, destructive, onConfirm }
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState(null); // string | null
  const [toast, setToast] = useState(null); // { message, type }
  const [globalLoadingOverlay, setGlobalLoadingOverlay] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // --------------------------------------------------------------------------
  // 4. CART, ORDERS, WISHLIST & FILTER STATE
  // --------------------------------------------------------------------------
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [notifications, setNotifications] = useState([
    {
      id: 'notif-1',
      title: 'Katalog Live Tersinkronisasi',
      body: 'Produk terbaru berhasil dimuat langsung dari server transaksi.',
      time: 'Baru saja',
      unread: true
    },
    {
      id: 'notif-2',
      title: 'Gratis Pengiriman Ekspres',
      body: 'Nikmati pengiriman prioritas tanpa minimum pembelian hari ini.',
      time: '2 jam lalu',
      unread: false
    }
  ]);

  // Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [sortBy, setSortBy] = useState('featured'); // 'featured' | 'price_asc' | 'price_desc'

  // Checkout Form State
  const [shippingForm, setShippingForm] = useState({
    fullName: 'Alex Rivera',
    address: 'Jl. Jenderal Sudirman Kav. 52-53',
    city: 'Jakarta Selatan, 12190',
    phone: '+62 812-8890-4412'
  });
  const [paymentMethod, setPaymentMethod] = useState('apple_pay');

  // --------------------------------------------------------------------------
  // 5. DERIVED DATA FROM MAPPED API PRODUCTS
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
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const shippingFee = cartSubtotal === 0 || cartSubtotal >= 500 ? 0 : 15;
  const taxAmount = Number((cartSubtotal * 0.11).toFixed(2));
  const cartTotal = Number((cartSubtotal + shippingFee + taxAmount).toFixed(2));

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  // --------------------------------------------------------------------------
  // 6. NAVIGATION HELPERS (`App` <-> `Standalone` Stack)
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
  // 7. CART & ORDER ACTIONS
  // --------------------------------------------------------------------------
  const handleAddToCart = (mappedProduct, variant) => {
    const isAvailable =
      mappedProduct.Product_Status.availability?.toLowerCase() === 'in stock';
    if (!isAvailable) {
      showToast('Produk sedang tidak tersedia', 'error');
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
          variantId: variant.id,
          itemGroupId: mappedProduct.Product_Information.item_group_id,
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

    showToast(`${mappedProduct.Product_Information.title} ditambahkan ke Cart`);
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
    setGlobalLoadingOverlay(true);

    setTimeout(() => {
      const newOrderId = `TRX-${Math.floor(100000 + Math.random() * 900000)}`;
      const paymentLabel =
        paymentMethod === 'apple_pay'
          ? 'Apple Pay •••• 4821'
          : paymentMethod === 'card'
          ? 'Kartu Kredit •••• 8834'
          : 'Virtual Account Instan';

      const newOrder = {
        id: newOrderId,
        date: new Date().toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }),
        status: 'Diproses',
        subtotal: cartSubtotal,
        shipping: shippingFee,
        tax: taxAmount,
        total: cartTotal,
        paymentMethod: paymentLabel,
        shippingAddress: `${shippingForm.fullName} — ${shippingForm.address}, ${shippingForm.city}`,
        items: [...cart],
        timeline: [
          { title: 'Pesanan Diterima', time: 'Baru saja', done: true },
          { title: 'Verifikasi Pembayaran', time: 'Selesai', done: true },
          { title: 'Pengemasan di Gudang', time: 'Estimasi hari ini', done: false },
          { title: 'Dikirim oleh Kurir', time: 'Estimasi besok', done: false }
        ]
      };

      setOrders((prev) => [newOrder, ...prev]);
      setCart([]);
      setGlobalLoadingOverlay(false);
      setSelectedOrderId(newOrderId);
      setStandalonePage('orderDetail');
      showToast('Pesanan berhasil dibuat!');
    }, 700);
  };

  const handleReorder = (order) => {
    setCart(order.items.map((item) => ({ ...item })));
    pushStandalonePage('cart');
    showToast('Item pesanan dikembalikan ke Cart');
  };

  // ==========================================================================
  // RENDER: APP PAGES (Home, Shop, Profile)
  // ==========================================================================

  const renderHomePage = () => {
    const heroProduct = mappedProducts[0];
    const saleProducts = mappedProducts.filter(
      (p) =>
        p.Variants[0]?.sale_price !== null &&
        p.Variants[0]?.sale_price < p.Variants[0]?.price
    );

    if (isLoadingProducts) {
      return (
        <div className="p-4 space-y-4">
          <div className="h-44 rounded-[26px] bg-white animate-pulse" />
          <div className="flex gap-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-9 w-24 rounded-full bg-white animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-48 rounded-[22px] bg-white animate-pulse" />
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
            Gagal Memuat Katalog
          </h3>
          <p className="text-[13px] text-[#8E8E93]">{fetchError}</p>
          <button
            onClick={fetchProductsFromAPI}
            className="px-5 py-2.5 rounded-full bg-[#007AFF] text-white text-[14px] font-semibold active:scale-95 transition-transform"
          >
            Muat Ulang API
          </button>
        </div>
      );
    }

    return (
      <div className="px-4 pt-3 pb-6 space-y-6">
        {/* Hero Spotlight dari Produk Pertama API */}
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
                    Beli $
                    {heroProduct.Variants[0]?.sale_price ??
                      heroProduct.Variants[0]?.price}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
              <div className="w-24 h-24 rounded-2xl bg-white/10 backdrop-blur-md p-2 flex items-center justify-center shrink-0 border border-white/15">
                <img
                  src={heroProduct.Variants[0]?.image_link}
                  alt={heroProduct.Product_Information.title}
                  className="w-full h-full object-cover rounded-xl"
                />
              </div>
            </div>
          </div>
        )}

        {/* Kategori Dinamis dari product_type API */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[16px] font-bold text-[#1C1C1E] tracking-tight">
              Kategori Produk
            </h3>
            <button
              onClick={() => switchMainTab('shop')}
              className="text-[13px] font-medium text-[#007AFF] active:opacity-60"
            >
              Semua ({mappedProducts.length})
            </button>
          </div>
          <div
            className="flex gap-2 overflow-x-auto pb-1"
            style={{ scrollbarWidth: 'none' }}
          >
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  switchMainTab('shop');
                }}
                className="px-4 py-2 rounded-full bg-white text-[#1C1C1E] text-[13px] font-semibold whitespace-nowrap shadow-[0_1px_3px_rgba(0,0,0,0.04)] border border-black/[0.04] active:bg-[#E5E5EA]"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Promo / Sale Price Items dari API */}
        {saleProducts.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#FF3B30]" />
                <h3 className="text-[16px] font-bold text-[#1C1C1E] tracking-tight">
                  Penawaran Spesial
                </h3>
              </div>
              <button
                onClick={() =>
                  setActiveModal({
                    title: 'Info Promo Katalog',
                    subtitle: 'Sinkronisasi Harga Real-Time',
                    content:
                      'Seluruh harga promo (sale_price) diambil langsung dari endpoint transaksi produk dan berlaku selama stok tersedia.'
                  })
                }
                className="text-[12px] font-medium text-[#007AFF] flex items-center gap-1"
              >
                <Info className="w-3.5 h-3.5" /> Info
              </button>
            </div>

            <div
              className="flex gap-3 overflow-x-auto pb-1"
              style={{ scrollbarWidth: 'none' }}
            >
              {saleProducts.map((prod) => {
                const v = prod.Variants[0];
                const discount = v.price - v.sale_price;
                return (
                  <div
                    key={prod.Product_Information.item_group_id}
                    onClick={() =>
                      openProductDetail(prod.Product_Information.item_group_id)
                    }
                    className="min-w-[230px] bg-white rounded-[22px] p-3 shadow-[0_2px_8px_rgba(0,0,0,0.03)] border border-black/[0.04] flex items-center gap-3 active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <img
                      src={v.image_link}
                      alt={prod.Product_Information.title}
                      className="w-16 h-16 rounded-2xl object-cover bg-[#F2F2F7] shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FF3B30]/10 text-[#FF3B30] mb-1">
                        Hemat ${discount}
                      </span>
                      <h4 className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                        {prod.Product_Information.title}
                      </h4>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-[15px] font-bold text-[#1C1C1E]">
                          ${v.sale_price}
                        </span>
                        <span className="text-[12px] text-[#8E8E93] line-through">
                          ${v.price}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Daftar Katalog Terbaru (iOS Inset Grouped List) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[16px] font-bold text-[#1C1C1E] tracking-tight">
              Katalog Live API
            </h3>
            <span className="text-[12px] text-[#8E8E93]">
              {mappedProducts.length} Item
            </span>
          </div>

          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            {mappedProducts.map((prod) => {
              const v = prod.Variants[0];
              const price = v?.sale_price ?? v?.price ?? 0;
              return (
                <div
                  key={prod.Product_Information.item_group_id}
                  onClick={() =>
                    openProductDetail(prod.Product_Information.item_group_id)
                  }
                  className="flex items-center gap-3.5 p-3.5 active:bg-[#F2F2F7] transition-colors cursor-pointer"
                >
                  <img
                    src={v?.image_link}
                    alt={prod.Product_Information.title}
                    className="w-14 h-14 rounded-2xl object-cover bg-[#F2F2F7] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#007AFF]">
                        {prod.Product_Information.brand}
                      </span>
                      <span className="text-[#C7C7CC]">•</span>
                      <span className="text-[11px] text-[#8E8E93]">
                        {prod.Variants.length} Varian
                      </span>
                    </div>
                    <h4 className="text-[15px] font-semibold text-[#1C1C1E] truncate">
                      {prod.Product_Information.title}
                    </h4>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[14px] font-bold text-[#1C1C1E]">
                        ${price}
                      </span>
                      {v?.sale_price && (
                        <span className="text-[12px] text-[#8E8E93] line-through">
                          ${v.price}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#C7C7CC] shrink-0" />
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
              placeholder="Cari produk, brand, kategori..."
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
            aria-label="Filter & Urutkan"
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
          <span>
            Menampilkan {filteredProducts.length} produk dari API
          </span>
          <button
            onClick={() =>
              setActiveTooltip(
                activeTooltip
                  ? null
                  : 'Data disinkronkan real-time dari endpoint trx-products'
              )
            }
            className="inline-flex items-center gap-1 text-[#007AFF] font-medium"
          >
            <Info className="w-3.5 h-3.5" /> Sumber Data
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
              Produk tidak ditemukan
            </h4>
            <p className="text-[13px] text-[#8E8E93]">
              Coba ubah kata kunci pencarian atau reset filter.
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
              Reset Filter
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
                    <div className="relative h-32 rounded-2xl bg-[#F2F2F7] mb-2.5 overflow-hidden">
                      <img
                        src={v?.image_link}
                        alt={prod.Product_Information.title}
                        className="w-full h-full object-cover"
                      />

                      {v?.sale_price && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF3B30] text-white">
                          SALE
                        </span>
                      )}

                      <button
                        onClick={(e) => toggleWishlist(groupId, e)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/85 backdrop-blur-md flex items-center justify-center shadow-2xs active:scale-90 transition-transform"
                        aria-label="Simpan Wishlist"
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
                    <h4 className="text-[14px] font-semibold text-[#1C1C1E] leading-snug line-clamp-2 mt-0.5">
                      {prod.Product_Information.title}
                    </h4>
                  </div>

                  <div className="flex items-center justify-between pt-3 mt-1">
                    <div>
                      <span className="text-[15px] font-bold text-[#1C1C1E]">
                        ${v?.sale_price ?? v?.price}
                      </span>
                      {v?.sale_price && (
                        <span className="block text-[11px] text-[#8E8E93] line-through leading-none">
                          ${v.price}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToCart(prod, v);
                      }}
                      disabled={!inStock}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90 ${
                        inStock
                          ? 'bg-[#007AFF] text-white shadow-xs'
                          : 'bg-[#E5E5EA] text-[#8E8E93] cursor-not-allowed'
                      }`}
                      aria-label="Tambah ke Cart"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                    </button>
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
              {wishlist.length} Produk Disimpan • {orders.length} Transaksi
            </p>
          </div>
        </div>

        {/* Riwayat Transaksi -> Navigates to Standalone OrderDetail */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Riwayat Pesanan ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <div className="bg-white rounded-[22px] p-6 text-center border border-black/[0.04] space-y-2">
              <p className="text-[14px] font-semibold text-[#1C1C1E]">
                Belum ada riwayat pesanan
              </p>
              <p className="text-[12px] text-[#8E8E93]">
                Checkout produk dari katalog untuk melihat detail pesanan di sini.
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
                      {ord.date} • ${ord.total.toFixed(2)}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#C7C7CC] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Pengaturan & Inspeksi Skema Mapping */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Pengaturan & Sistem
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            <div className="p-3.5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#007AFF] text-white flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-[#1C1C1E]">
                  Alamat Pengiriman
                </p>
                <p className="text-[12px] text-[#8E8E93] truncate">
                  {shippingForm.address}, {shippingForm.city}
                </p>
              </div>
            </div>

            <button
              onClick={() =>
                setActiveModal({
                  title: 'Skema Mapping Produk Aktif',
                  subtitle: 'Struktur Objek API Tervalidasi',
                  content: `Total ${mappedProducts.length} grup produk berhasil dipetakan ke format Product_Information, Product_Status, Product_Link, Product_Labels, dan Variants[].`
                })
              }
              className="w-full p-3.5 flex items-center gap-3 text-left active:bg-[#F2F2F7]"
            >
              <div className="w-8 h-8 rounded-lg bg-[#34C759] text-white flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-medium text-[#1C1C1E]">
                  Inspeksi Data Mapping API
                </p>
                <p className="text-[12px] text-[#8E8E93]">
                  Lihat status struktur JSON produk
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
            </button>

            <button
              onClick={() =>
                setActiveDialog({
                  title: 'Sinkronisasi Ulang Katalog?',
                  message:
                    'Aplikasi akan mengambil ulang daftar produk terbaru dari server Supabase.',
                  confirmLabel: 'Sinkronkan',
                  destructive: false,
                  onConfirm: () => {
                    fetchProductsFromAPI();
                    showToast('Katalog diperbarui dari server');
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
                  Refresh Endpoint Produk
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
        <div className="px-4 pt-3">
          <div className="relative h-64 rounded-[28px] bg-white overflow-hidden shadow-xs border border-black/[0.04] flex items-center justify-center">
            <img
              src={activeImage}
              alt={info.title}
              className="w-full h-full object-cover"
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
            <span className="text-[26px] font-extrabold text-[#1C1C1E]">
              ${currentVariant.sale_price ?? currentVariant.price}
            </span>
            {currentVariant.sale_price && (
              <>
                <span className="text-[16px] text-[#8E8E93] line-through">
                  ${currentVariant.price}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[12px] font-bold bg-[#34C759]/15 text-[#248A3D]">
                  Hemat ${currentVariant.price - currentVariant.sale_price}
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

        {/* Variants Selector (Color & Size dari Variants[]) */}
        <div className="px-4">
          <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#8E8E93]">
                Varian Tersedia ({variants.length})
              </span>
              <span className="text-[13px] font-semibold text-[#1C1C1E]">
                {currentVariant.color} • {currentVariant.size}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {variants.map((v, idx) => {
                const isSelected = idx === selectedVariantIdx;
                return (
                  <button
                    key={v.id || idx}
                    onClick={() => {
                      setSelectedVariantIdx(idx);
                      setSelectedImageIdx(0);
                    }}
                    className={`p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all ${
                      isSelected
                        ? 'bg-[#007AFF]/8 border-[#007AFF]'
                        : 'bg-[#F2F2F7] border-transparent'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: resolveColorHex(v.color) }}
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[#1C1C1E] truncate">
                        {v.color}
                      </p>
                      <p className="text-[11px] text-[#8E8E93] truncate">
                        {v.size} • ${v.sale_price ?? v.price}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Deskripsi & Metadata Struktur Mapping */}
        <div className="px-4 space-y-3">
          <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#1C1C1E]">Deskripsi</h3>
              <button
                onClick={() => setActiveBottomSheet('productSpecs')}
                className="text-[12px] font-semibold text-[#007AFF]"
              >
                Detail Atribut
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
                Tautan Produk Resmi <ExternalLink className="w-3.5 h-3.5" />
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
            Keranjang Belanja Kosong
          </h2>
          <p className="text-[14px] text-[#8E8E93] max-w-[260px] mx-auto">
            Pilih produk dari katalog API untuk mulai berbelanja.
          </p>
          <button
            onClick={() => switchMainTab('shop')}
            className="px-6 py-3 rounded-full bg-[#007AFF] text-white text-[15px] font-semibold shadow-xs active:scale-95 transition-transform"
          >
            Jelajahi Katalog
          </button>
        </div>
      );
    }

    return (
      <div className="px-4 pt-3 pb-8 space-y-5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93]">
            Daftar Item ({cartCount})
          </span>
          <button
            onClick={() =>
              setActiveDialog({
                title: 'Kosongkan Keranjang?',
                message: 'Semua item di dalam keranjang belanja akan dihapus.',
                confirmLabel: 'Kosongkan',
                destructive: true,
                onConfirm: () => {
                  setCart([]);
                  showToast('Keranjang telah dikosongkan');
                }
              })
            }
            className="text-[13px] font-semibold text-[#FF3B30] flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus Semua
          </button>
        </div>

        {/* Cart Items List */}
        <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
          {cart.map((item) => (
            <div key={item.key} className="p-3.5 flex items-center gap-3">
              <img
                src={item.image}
                alt={item.title}
                className="w-16 h-16 rounded-2xl object-cover bg-[#F2F2F7] shrink-0"
              />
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
                  ${(item.unitPrice * item.quantity).toFixed(2)}
                </p>
              </div>

              <div className="flex items-center bg-[#F2F2F7] rounded-full p-1 border border-black/[0.04]">
                <button
                  onClick={() => updateCartQty(item.key, -1)}
                  className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90"
                  aria-label="Kurangi"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-7 text-center text-[13px] font-bold text-[#1C1C1E]">
                  {item.quantity}
                </span>
                <button
                  onClick={() => updateCartQty(item.key, 1)}
                  className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90"
                  aria-label="Tambah"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Ringkasan Estimasi */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2">
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Subtotal ({cartCount} item)</span>
            <span className="font-semibold text-[#1C1C1E]">
              ${cartSubtotal.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Estimasi Pengiriman</span>
            <span className="font-semibold text-[#34C759]">
              {shippingFee === 0 ? 'GRATIS' : `$${shippingFee.toFixed(2)}`}
            </span>
          </div>
          <div className="pt-2 border-t border-[#E5E5EA] flex justify-between items-baseline">
            <span className="text-[15px] font-bold text-[#1C1C1E]">
              Total Sementara
            </span>
            <span className="text-[20px] font-extrabold text-[#1C1C1E]">
              ${(cartSubtotal + shippingFee).toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderCheckoutPage = () => {
    return (
      <div className="px-4 pt-3 pb-8 space-y-5">
        {/* Ringkasan Item Singkat */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Ringkasan Pesanan ({cartCount} Item)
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
                  ${(item.unitPrice * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Form Pengiriman */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Alamat Tujuan
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            <div className="px-4 py-2.5 flex items-center justify-between gap-3">
              <label className="text-[13px] font-medium text-[#8E8E93] w-20">
                Penerima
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
                Alamat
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
                Kota / Pos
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

        {/* Metode Pembayaran */}
        <div>
          <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#8E8E93] px-1 mb-2">
            Metode Pembayaran
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            {[
              {
                id: 'apple_pay',
                title: 'Apple Pay',
                sub: 'Otentikasi biometrik instan •••• 4821'
              },
              {
                id: 'card',
                title: 'Kartu Kredit / Debit',
                sub: 'Visa / Mastercard •••• 8834'
              },
              {
                id: 'va',
                title: 'Virtual Account Instan',
                sub: 'Verifikasi otomatis 24 jam'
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

        {/* Rincian Tagihan */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2">
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Subtotal</span>
            <span className="text-[#1C1C1E] font-medium">
              ${cartSubtotal.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>Ongkos Kirim</span>
            <span className="text-[#34C759] font-semibold">
              {shippingFee === 0 ? 'GRATIS' : `$${shippingFee.toFixed(2)}`}
            </span>
          </div>
          <div className="flex justify-between text-[14px] text-[#8E8E93]">
            <span>PPN (11%)</span>
            <span className="text-[#1C1C1E] font-medium">
              ${taxAmount.toFixed(2)}
            </span>
          </div>
          <div className="pt-2.5 border-t border-[#E5E5EA] flex justify-between items-baseline">
            <span className="text-[16px] font-bold text-[#1C1C1E]">
              Total Bayar
            </span>
            <span className="text-[20px] font-extrabold text-[#1C1C1E]">
              ${cartTotal.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#8E8E93]">
          <ShieldCheck className="w-4 h-4 text-[#34C759]" />
          <span>Transaksi terenkripsi end-to-end</span>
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
                Tanggal: {selectedOrder.date}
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
            Status Pengiriman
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
            Produk Dibeli
          </h3>
          <div className="bg-white rounded-[22px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] divide-y divide-[#E5E5EA]/70">
            {selectedOrder.items.map((item, idx) => (
              <div key={idx} className="p-3.5 flex items-center gap-3">
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-14 h-14 rounded-2xl object-cover bg-[#F2F2F7] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-[14px] font-semibold text-[#1C1C1E] truncate">
                    {item.title}
                  </h4>
                  <p className="text-[12px] text-[#8E8E93]">
                    {item.color} • {item.size} • Qty {item.quantity}
                  </p>
                </div>
                <span className="text-[14px] font-bold text-[#1C1C1E]">
                  ${(item.unitPrice * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Digital Receipt */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.04] space-y-2 text-[13px]">
          <div className="flex justify-between">
            <span className="text-[#8E8E93]">Pembayaran</span>
            <span className="font-semibold text-[#1C1C1E]">
              {selectedOrder.paymentMethod}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E8E93]">Subtotal</span>
            <span className="text-[#1C1C1E]">
              ${selectedOrder.subtotal.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8E8E93]">PPN</span>
            <span className="text-[#1C1C1E]">
              ${selectedOrder.tax.toFixed(2)}
            </span>
          </div>
          <div className="pt-2 border-t border-[#E5E5EA] flex justify-between items-baseline">
            <span className="text-[15px] font-bold text-[#1C1C1E]">
              Total Dibayar
            </span>
            <span className="text-[18px] font-extrabold text-[#1C1C1E]">
              ${selectedOrder.total.toFixed(2)}
            </span>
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

        {/* 3. POPOVER (Quick Store Menu di Header) */}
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
                <span>Buka Navigasi Drawer</span>
                <Menu className="w-4 h-4 text-[#8E8E93]" />
              </button>
              <button
                onClick={() => {
                  setIsPopoverOpen(false);
                  fetchProductsFromAPI();
                }}
                className="w-full px-4 py-3 text-left text-[14px] font-medium text-[#1C1C1E] flex items-center justify-between active:bg-[#F2F2F7]"
              >
                <span>Sinkronkan Katalog</span>
                <RotateCcw className="w-4 h-4 text-[#007AFF]" />
              </button>
              <button
                onClick={() => {
                  setIsPopoverOpen(false);
                  setActiveModal({
                    title: 'iOS Storefront UI Kit',
                    subtitle: 'Gemini Canvas Architecture',
                    content:
                      'Aplikasi ini mematuhi layout flex-column max-width 500px dengan konsumsi endpoint produk Supabase secara langsung.'
                  });
                }}
                className="w-full px-4 py-3 text-left text-[14px] font-medium text-[#1C1C1E] flex items-center justify-between active:bg-[#F2F2F7]"
              >
                <span>Tentang Aplikasi</span>
                <Info className="w-4 h-4 text-[#8E8E93]" />
              </button>
            </div>
          </div>
        )}

        {/* 4. DRAWER (Slide-over Navigation Drawer) */}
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
                    { label: 'Beranda', action: () => switchMainTab('home') },
                    { label: 'Katalog Produk', action: () => switchMainTab('shop') },
                    { label: 'Keranjang Belanja', action: () => openCartPage() },
                    { label: 'Akun & Pesanan', action: () => switchMainTab('profile') }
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

        {/* 5. BOTTOM SHEET (Filters, Notifications, Product Specs) */}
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
                      Filter & Urutkan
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
                      Urutkan Harga
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'featured', label: 'Default' },
                        { id: 'price_asc', label: 'Termurah' },
                        { id: 'price_desc', label: 'Termahal' }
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
                      Filter Brand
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
                    Terapkan Filter
                  </button>
                </>
              )}

              {activeBottomSheet === 'notifications' && (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[18px] font-bold text-[#1C1C1E]">
                      Notifikasi
                    </h3>
                    <button
                      onClick={() =>
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, unread: false }))
                        )
                      }
                      className="text-[13px] font-semibold text-[#007AFF]"
                    >
                      Tandai Dibaca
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
                      Atribut Skema Produk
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
                        unit
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* 6. MODAL (Center Card Modal) */}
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
                Mengerti
              </button>
            </div>
          </div>
        )}

        {/* 7. DIALOG (iOS Alert Confirmation Dialog) */}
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
                  Batal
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
                Memproses Transaksi...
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
        return selectedProduct?.Product_Information.brand || 'Detail Produk';
      case 'cart':
        return 'Keranjang';
      case 'checkout':
        return 'Checkout';
      case 'orderDetail':
        return 'Detail Pesanan';
      default:
        return '';
    }
  };

  return (
    <>
      <style>{`
        html, body, #root {
          height: 100%;
          width: 100%;
          margin: 0;
          padding: 0;
          overflow: hidden;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, sans-serif;
          -webkit-font-smoothing: antialiased;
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
              <header className="shrink-0 z-30 bg-[#F2F2F7]/88 backdrop-blur-xl border-b border-black/[0.06] px-4 py-3 flex items-center justify-between">
                {/* Logo (Juga memicu Popover / Drawer) */}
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
                        ? 'Beranda'
                        : activeTab === 'shop'
                        ? 'Katalog'
                        : 'Profil'}
                    </span>
                  </div>
                </button>

                {/* Notification & Cart */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveBottomSheet('notifications')}
                    className="relative w-10 h-10 rounded-full bg-white border border-black/[0.05] flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90 transition-transform"
                    aria-label="Notifikasi"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#FF3B30]" />
                    )}
                  </button>

                  <button
                    onClick={openCartPage}
                    className="relative w-10 h-10 rounded-full bg-white border border-black/[0.05] flex items-center justify-center text-[#1C1C1E] shadow-2xs active:scale-90 transition-transform"
                    aria-label="Keranjang Belanja"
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
              <nav className="shrink-0 bg-white/90 backdrop-blur-xl border-t border-black/[0.08] px-6 pt-2 pb-4 z-30">
                <div className="flex items-center justify-around">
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
              <header className="shrink-0 z-30 bg-[#F2F2F7]/88 backdrop-blur-xl border-b border-black/[0.06] px-3 py-2.5 flex items-center justify-between">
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
                <footer className="shrink-0 bg-white/90 backdrop-blur-xl border-t border-black/[0.08] px-4 pt-3 pb-5 z-30">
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
                      className="w-full py-3.5 px-6 rounded-full bg-[#007AFF] text-white text-[16px] font-bold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(0,122,255,0.32)] active:scale-[0.98] transition-transform disabled:bg-[#E5E5EA] disabled:text-[#8E8E93] disabled:shadow-none"
                    >
                      <ShoppingBag className="w-4 h-4 stroke-[2.3]" />
                      <span>
                        Tambah ke Cart • $
                        {(
                          selectedProduct.Variants[selectedVariantIdx] ||
                          selectedProduct.Variants[0]
                        )?.sale_price ??
                          (
                            selectedProduct.Variants[selectedVariantIdx] ||
                            selectedProduct.Variants[0]
                          )?.price}
                      </span>
                    </button>
                  )}

                  {standalonePage === 'cart' && cart.length > 0 && (
                    <button
                      onClick={openCheckoutPage}
                      className="w-full py-3.5 px-6 rounded-full bg-[#007AFF] text-white text-[16px] font-bold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(0,122,255,0.32)] active:scale-[0.98] transition-transform"
                    >
                      <span>Lanjut ke Checkout • ${cartSubtotal.toFixed(2)}</span>
                    </button>
                  )}

                  {standalonePage === 'checkout' && (
                    <button
                      onClick={handlePlaceOrder}
                      disabled={cart.length === 0}
                      className="w-full py-3.5 px-6 rounded-full bg-[#1C1C1E] text-white text-[16px] font-bold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.2)] active:scale-[0.98] transition-transform disabled:opacity-50"
                    >
                      <span>Bayar Sekarang • ${cartTotal.toFixed(2)}</span>
                    </button>
                  )}

                  {standalonePage === 'orderDetail' && selectedOrder && (
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() =>
                          setActiveModal({
                            title: 'Bantuan Pesanan',
                            subtitle: selectedOrder.id,
                            content:
                              'Tim dukungan pelanggan siap membantu pelacakan pengiriman atau pengembalian barang untuk pesanan ini.'
                          })
                        }
                        className="flex-1 py-3.5 px-4 rounded-full bg-[#E5E5EA] text-[#1C1C1E] text-[15px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                      >
                        <HelpCircle className="w-4 h-4" />
                        <span>Bantuan</span>
                      </button>
                      <button
                        onClick={() => handleReorder(selectedOrder)}
                        className="flex-[1.5] py-3.5 px-5 rounded-full bg-[#007AFF] text-white text-[15px] font-bold flex items-center justify-center gap-1.5 shadow-[0_4px_14px_rgba(0,122,255,0.3)] active:scale-[0.98]"
                      >
                        <RotateCcw className="w-4 h-4 stroke-[2.3]" />
                        <span>Pesan Lagi</span>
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

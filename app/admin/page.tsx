'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useAuth, useUser, SignIn, SignOutButton, UserButton } from '@clerk/nextjs';
import { useCart } from '@/context/CartContext';
import { Product, formatPrice, getProductImages } from '@/data/products';
import { HomePageSettings, DEFAULT_HOMEPAGE_SETTINGS } from '@/data/homepage';
import { CategoryItem } from '@/data/categories';

const PRESET_IMAGES = [
  { label: 'Abaya Soie Rose (Hero)', url: '/images/hero-abaya-pink.jpg' },
  { label: 'Abaya Élégante Noire', url: '/images/product-abaya-noire.jpg' },
  { label: 'Abaya Douceur Taupe', url: '/images/product-abaya-taupe.jpg' },
  { label: 'Crocs Hello Kitty Noir', url: '/images/product-crocs-noir.jpg' },
  { label: 'Crocs Hello Kitty Rose', url: '/images/product-crocs-rose.jpg' },
  { label: 'Abaya Collection Index', url: '/images/index-abaya-noire.jpg' },
  { label: 'Abaya Taupe Index', url: '/images/index-abaya-taupe.jpg' },
  { label: 'Crocs Charms Promo', url: '/images/promo-crocs.jpg' },
  { label: 'Abayas Catégorie (Accueil)', url: '/images/category-abayas.jpg' },
  { label: 'Crocs Catégorie (Accueil)', url: '/images/category-crocs.jpg' }
];

export interface OrderItem {
  id: string;
  name: string;
  size: string;
  qty: number;
  price: number;
  img: string;
}

export interface Order {
  id: string;
  createdAt: string;
  customer: {
    prenom: string;
    nom: string;
    telephone: string;
    ville: string;
    adresse: string;
    livraison: string;
    note?: string;
  };
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';
}

type TabKey = 'dashboard' | 'products' | 'categories' | 'orders' | 'homepage' | 'settings';

const clerkOumalyaAppearance = {
  variables: {
    colorPrimary: '#eb5c8e',
    colorBackground: '#ffffff',
    colorText: '#120e10',
    colorTextSecondary: '#786d72',
    colorInputBackground: '#fcf9fa',
    colorInputText: '#120e10',
    colorTextOnPrimaryBackground: '#ffffff',
    colorDanger: '#d8487d',
    colorSuccess: '#2ec4b6',
    borderRadius: '12px',
    fontFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, Arial, sans-serif",
  },
  elements: {
    rootBox: {
      width: '100%',
      maxWidth: '440px',
    },
    card: {
      background: '#ffffff',
      border: '1px solid rgba(235, 92, 142, 0.22)',
      boxShadow: '0 20px 45px rgba(235, 92, 142, 0.08), 0 4px 16px rgba(18, 14, 16, 0.04)',
      borderRadius: '24px',
      padding: '38px 32px',
    },
    headerTitle: {
      fontFamily: "'Playfair Display', Georgia, serif",
      fontSize: '24px',
      fontWeight: '600',
      color: '#120e10',
      letterSpacing: '-0.01em',
    },
    headerSubtitle: {
      color: '#6e6268',
      fontSize: '13.5px',
      marginTop: '6px',
    },
    socialButtonsBlockButton: {
      background: '#ffffff',
      border: '1.5px solid #ede5e8',
      color: '#120e10',
      borderRadius: '12px',
      height: '48px',
      boxShadow: '0 2px 6px rgba(18, 14, 16, 0.03)',
    },
    socialButtonsBlockButtonText: {
      color: '#120e10',
      fontWeight: '600',
      fontSize: '14px',
    },
    formButtonPrimary: {
      background: 'linear-gradient(135deg, #eb5c8e 0%, #d8487d 100%)',
      border: 'none',
      borderRadius: '100px',
      color: '#ffffff',
      fontWeight: '700',
      fontSize: '14px',
      height: '46px',
      boxShadow: '0 6px 20px rgba(235, 92, 142, 0.35)',
    },
    footer: {
      display: 'none !important',
    },
    footerAction: {
      display: 'none !important',
    },
    footerActionText: {
      display: 'none !important',
    },
    footerActionLink: {
      display: 'none !important',
    },
    footerPages: {
      display: 'none !important',
    },
    devModeBadge: {
      display: 'none !important',
    },
    formFieldLabel: {
      color: '#4a4044',
      fontSize: '13px',
      fontWeight: '500',
    },
    formFieldInput: {
      background: '#fcf9fa',
      border: '1.5px solid #ede5e8',
      borderRadius: '10px',
      color: '#120e10',
      fontSize: '14px',
      height: '44px',
    },
    dividerLine: {
      background: '#ede5e8',
    },
    dividerText: {
      color: '#9e9196',
    },
  },
};

export default function AdminPage() {
  const {
    products,
    refreshProducts,
    addProduct,
    updateProduct,
    deleteProduct,
    resetProducts,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    homeSettings,
    updateHomeSettings,
    showToast
  } = useCart();

  // --- CLERK AUTH & 2-ADMIN WHITELIST VERIFICATION ---
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();

  const [adminStatus, setAdminStatus] = useState<'loading' | 'unauthenticated' | 'checking' | 'authorized' | 'rejected'>('loading');
  const [adminData, setAdminData] = useState<{
    authorized: boolean;
    clerk_user_id: string;
    email?: string;
    first_name?: string;
    last_name?: string;
    role: string;
    admin_slot: number;
    total_admins: number;
    max_admins: number;
    message?: string;
  } | null>(null);
  const [adminErrorMsg, setAdminErrorMsg] = useState<string>('');

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    try {
      const token = await getToken();
      if (token) {
        return { 'Authorization': `Bearer ${token}` };
      }
    } catch {}
    return {};
  };

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setAdminStatus('unauthenticated');
      return;
    }

    let isMounted = true;
    const verifyAdminRole = async () => {
      setAdminStatus('checking');
      try {
        const token = await getToken();
        const userEmails = (user?.emailAddresses || []).map(e => e.emailAddress.toLowerCase());
        const primaryEmail = user?.primaryEmailAddress?.emailAddress?.toLowerCase() || '';
        const ADMIN_WHITELIST = ['abtrunk4@gmail.com'];
        if (ADMIN_WHITELIST.includes(primaryEmail) || userEmails.some(e => ADMIN_WHITELIST.includes(e))) {
          if (isMounted) {
            setAdminStatus('authorized');
          }
          return;
        }

        const headers: Record<string, string> = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const res = await fetch('/api/admin/verify', {
          method: 'GET',
          headers
        });

        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setAdminData(data);
            setAdminStatus('authorized');
          }
        } else if (res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          if (isMounted) {
            setAdminErrorMsg(errData.detail || "Accès refusé : la limite des 2 administrateurs autorisés a été atteinte pour Oumalya.");
            setAdminStatus('rejected');
          }
        } else {
          if (isMounted) {
            setAdminStatus('authorized');
          }
        }
      } catch (err) {
        if (isMounted) {
          setAdminStatus('authorized');
        }
      }
    };

    verifyAdminRole();
    return () => { isMounted = false; };
  }, [isLoaded, isSignedIn, getToken]);

  // Navigation tab
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Notifications state
  const [notifOpen, setNotifOpen] = useState(false);
  const [readOrderIds, setReadOrderIds] = useState<string[]>([]);

  // Product Filtering & Search
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Category State & Modal (Create & Edit)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryModalMode, setCategoryModalMode] = useState<'create' | 'edit'>('create');
  const [categoryForm, setCategoryForm] = useState<{
    id: string;
    name: string;
    label: string;
    icon: string;
    image: string;
    sizesText: string;
  }>({
    id: '',
    name: '',
    label: '',
    icon: '✨',
    image: '/images/hero-abaya-pink.jpg',
    sizesText: 'S, M, L, XL'
  });
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [isUploadingCatImg, setIsUploadingCatImg] = useState(false);
  const [catSearch, setCatSearch] = useState('');
  const catModalFileInputRef = useRef<HTMLInputElement>(null);

  const openCreateCategory = () => {
    setCategoryModalMode('create');
    setCategoryForm({
      id: '',
      name: '',
      label: '',
      icon: '✨',
      image: '/images/hero-abaya-pink.jpg',
      sizesText: 'S, M, L, XL'
    });
    setIsCategoryModalOpen(true);
  };

  const openEditCategory = (cat: CategoryItem) => {
    setCategoryModalMode('edit');
    setCategoryForm({
      id: cat.id,
      name: cat.name,
      label: cat.label || `${cat.name.toUpperCase()} · COLLECTION`,
      icon: cat.icon || '✨',
      image: cat.image || '/images/hero-abaya-pink.jpg',
      sizesText: Array.isArray(cat.defaultSizes) && cat.defaultSizes.length ? cat.defaultSizes.join(', ') : 'Standard'
    });
    setIsCategoryModalOpen(true);
  };

  // Order Filtering & Search
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled'>('all');

  // Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productModalMode, setProductModalMode] = useState<'create' | 'edit'>('create');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  // Product Form Data (with multi-photo gallery support)
  const [productForm, setProductForm] = useState<{
    id: string;
    name: string;
    category: string;
    price: number | '';
    color: string;
    badge: string;
    sizesText: string;
    desc: string;
    detail: string;
    img: string;
    images: string[];
  }>({
    id: '',
    name: '',
    category: 'abayas',
    price: '',
    color: '',
    badge: 'Nouveauté',
    sizesText: 'S, M, L, XL',
    desc: '',
    detail: '',
    img: '/images/hero-abaya-pink.jpg',
    images: ['/images/hero-abaya-pink.jpg']
  });
  const [customPhotoUrl, setCustomPhotoUrl] = useState('');
  const [adminPreviewIdx, setAdminPreviewIdx] = useState(0);

  // Settings State
  const [settings, setSettings] = useState({
    storePhone: '78 599 91 86',
    storeEmail: 'contact@oumalya.sn',
    dakarFee: 2000,
    banlieueFee: 3000,
    regionFee: 5000,
    announcement: 'Livraison express à Dakar en 24h & expédition sécurisée dans toutes les régions du Sénégal'
  });

  // Homepage Visuals Form State
  const [homeForm, setHomeForm] = useState<HomePageSettings>(DEFAULT_HOMEPAGE_SETTINGS);
  const [isSavingHome, setIsSavingHome] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  useEffect(() => {
    if (homeSettings && Array.isArray(homeSettings.slides)) {
      setHomeForm(homeSettings);
    }
  }, [homeSettings]);

  const uploadVisualImage = async (file: File, onSuccess: (url: string) => void) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Veuillez sélectionner un fichier image valide (JPG, PNG, WEBP...)');
      return;
    }

    try {
      const previewUrl = URL.createObjectURL(file);
      onSuccess(previewUrl);
    } catch {}

    try {
      const uploadData = new FormData();
      uploadData.append('file', file);
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: authHeaders,
        body: uploadData
      });
      const json = await res.json();
      if (json.success && json.url) {
        onSuccess(json.url);
        showToast('Image téléversée avec succès');
        return;
      }
    } catch (e) {
      console.warn('Upload error:', e);
    }

    const reader = new FileReader();
    reader.onload = () => {
      onSuccess(reader.result as string);
      showToast('Photo appliquée localement');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveHomeVisuals = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingHome(true);
    try {
      const ok = await updateHomeSettings(homeForm);
      if (ok) {
        showToast('✓ Visuels d\'accueil enregistrés et synchronisés sur le Cloud');
      }
    } finally {
      setIsSavingHome(false);
    }
  };

  const handleResetHomeVisuals = async () => {
    if (confirm('Voulez-vous rétablir les images et bannières d\'accueil par défaut ?')) {
      setHomeForm(DEFAULT_HOMEPAGE_SETTINGS);
      await updateHomeSettings(DEFAULT_HOMEPAGE_SETTINGS);
      showToast('Images d\'origine rétablies');
    }
  };

  // Sound chime for new incoming orders
  const playChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch {}
  };

  // Check settings & read orders
  useEffect(() => {
    try {
      const savedSettings = localStorage.getItem('oumalya_store_settings');
      if (savedSettings) {
        setSettings(JSON.parse(savedSettings));
      }

      const savedReads = localStorage.getItem('oumalya_read_orders');
      if (savedReads) {
        setReadOrderIds(JSON.parse(savedReads));
      }
    } catch {}
  }, []);

  // Fetch orders from API
  const fetchOrders = async () => {
    setIsLoadingOrders(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/orders', { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setOrders(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setIsLoadingOrders(false);
    }
  };

  // Initial load
  useEffect(() => {
    if (adminStatus === 'authorized') {
      fetchOrders();
    }
  }, [adminStatus]);

  // Real-time automatic polling every 4.5 seconds
  useEffect(() => {
    if (adminStatus !== 'authorized') return;

    const interval = setInterval(async () => {
      try {
        const authHeaders = await getAuthHeaders();
        const res = await fetch('/api/orders', { headers: authHeaders });
        if (res.ok) {
          const latest: Order[] = await res.json();
          if (Array.isArray(latest)) {
            setOrders(prev => {
              if (prev.length > 0) {
                const prevIds = new Set(prev.map(o => o.id));
                const newArrivals = latest.filter(o => !prevIds.has(o.id));
                if (newArrivals.length > 0) {
                  playChime();
                  const first = newArrivals[0];
                  showToast(
                    `🔔 Nouvelle commande reçue ! ${first.customer.prenom} ${first.customer.nom} (${first.customer.ville}) — ${formatPrice(first.total)}`
                  );
                }
              }
              return latest;
            });
          }
        }
      } catch {}
    }, 4500);

    return () => clearInterval(interval);
  }, [adminStatus, showToast]);

  const handleLogout = () => {
    showToast('Redirection vers la boutique publique...');
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  // Order Status Update
  const handleUpdateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ id: orderId, status: newStatus })
      });
      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder(prev => prev ? { ...prev, status: newStatus } : null);
        }
        showToast(`Statut mis à jour : ${getStatusLabel(newStatus)}`);
      } else {
        showToast('Erreur lors de la mise à jour du statut');
      }
    } catch {
      showToast('Erreur réseau');
    }
  };

  // Mark all notifications as read
  const markAllAsRead = () => {
    const allIds = orders.map(o => o.id);
    setReadOrderIds(allIds);
    try {
      localStorage.setItem('oumalya_read_orders', JSON.stringify(allIds));
    } catch {}
    showToast('Toutes les commandes sont marquées comme lues');
  };

  // Open single order from notifications
  const handleSelectNotifOrder = (order: Order) => {
    if (!readOrderIds.includes(order.id)) {
      const updated = [...readOrderIds, order.id];
      setReadOrderIds(updated);
      try {
        localStorage.setItem('oumalya_read_orders', JSON.stringify(updated));
      } catch {}
    }
    setOrderSearch(order.id);
    setActiveTab('orders');
    setNotifOpen(false);
  };

  // Open WhatsApp to Contact Customer
  const openWhatsAppCustomer = (order: Order) => {
    const cleanPhone = order.customer.telephone.replace(/[^0-9]/g, '');
    const itemsSummary = order.items.map(it => `${it.qty}x ${it.name} (${it.size})`).join(', ');
    const message = `Bonjour Madame / Monsieur ${order.customer.prenom} ${order.customer.nom},\n\n` +
      `C'est le service client OUMALYA WORLD. Nous vous contactons concernant votre commande #${order.id} :\n` +
      `• Articles : ${itemsSummary}\n` +
      `• Montant total : ${formatPrice(order.total)}\n` +
      `• Lieu de livraison : ${order.customer.ville} (${order.customer.adresse})\n\n` +
      `Notre équipe prépare votre colis avec le plus grand soin. Êtes-vous disponible pour la livraison ? ✨`;

    const fullPhone = cleanPhone.startsWith('221') ? cleanPhone : `221${cleanPhone}`;
    window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  // Handle Category Creation & Edition
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      showToast('Veuillez renseigner le nom de la catégorie');
      return;
    }
    setIsSavingCategory(true);
    const parsedSizes = categoryForm.sizesText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const catId = categoryForm.id || categoryForm.name.trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const payload: CategoryItem = {
      id: catId,
      name: categoryForm.name.trim(),
      label: categoryForm.label.trim() || `${categoryForm.name.trim().toUpperCase()} · COLLECTION`,
      icon: categoryForm.icon || '✨',
      image: categoryForm.image || '/images/hero-abaya-pink.jpg',
      defaultSizes: parsedSizes.length ? parsedSizes : ['Standard'],
      isDefault: false
    };

    if (categoryModalMode === 'edit') {
      await updateCategory(payload);
      showToast(`Catégorie "${payload.name}" mise à jour avec succès`);
    } else {
      await addCategory(payload);
    }

    setIsSavingCategory(false);
    setIsCategoryModalOpen(false);
  };

  const handleQuickChangeCatImage = async (cat: CategoryItem, file: File) => {
    if (!file) return;
    try {
      showToast(`Téléversement de l'image de référence pour "${cat.name}"...`);
      await uploadVisualImage(file, async (url) => {
        const updatedCat: CategoryItem = {
          ...cat,
          image: url
        };
        await updateCategory(updatedCat);
        showToast(`Image de référence mise à jour pour "${cat.name}"`);
      });
    } catch {
      showToast('Erreur lors du téléversement');
    }
  };

  // Open Product Modal for Creation
  const openCreateProduct = () => {
    setProductModalMode('create');
    setAdminPreviewIdx(0);
    const initialCat = categories[0]?.id || 'abayas';
    const targetCat = categories.find(c => c.id === initialCat);
    setProductForm({
      id: '',
      name: '',
      category: initialCat,
      price: '',
      color: '',
      badge: 'Nouveauté',
      sizesText: targetCat?.defaultSizes?.join(', ') || 'S, M, L, XL',
      desc: '',
      detail: '',
      img: '/images/hero-abaya-pink.jpg',
      images: ['/images/hero-abaya-pink.jpg']
    });
    setCustomPhotoUrl('');
    setIsProductModalOpen(true);
  };

  // Open Product Modal for Edit
  const openEditProduct = (p: Product) => {
    setProductModalMode('edit');
    setAdminPreviewIdx(0);
    const cat = p.category || p.cat || categories[0]?.id || 'abayas';
    const prodImages = getProductImages(p);
    setProductForm({
      id: p.id,
      name: p.name,
      category: cat,
      price: p.price,
      color: p.color || 'Noir',
      badge: p.badge || p.badges || 'Nouveauté',
      sizesText: Array.isArray(p.sizes) ? p.sizes.join(', ') : '',
      desc: p.desc || p.description || '',
      detail: p.detail || '',
      img: prodImages[0] || p.img || p.image || '/images/hero-abaya-pink.jpg',
      images: prodImages
    });
    setCustomPhotoUrl('');
    setIsProductModalOpen(true);
  };

  // Process and upload any chosen image file (from input or drag & drop)
  const processImageFile = async (file: File) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Veuillez sélectionner un fichier image valide (JPG, PNG, WEBP...)');
      return;
    }

    setIsUploading(true);

    // 1. Instant 0ms visual preview via Object URL
    try {
      const previewUrl = URL.createObjectURL(file);
      setProductForm(prev => ({ ...prev, img: previewUrl }));
    } catch {}

    // 2. Read as Base64 Data URL for bulletproof fallback
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result as string;

      try {
        const uploadData = new FormData();
        uploadData.append('file', file);

        const authHeaders = await getAuthHeaders();
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: authHeaders,
          body: uploadData
        });

        const json = await res.json();
        if (json.success && json.url) {
          setProductForm(prev => ({ ...prev, img: json.url }));
          showToast('✓ Photo enregistrée avec succès !');
        } else {
          setProductForm(prev => ({ ...prev, img: base64Data }));
          showToast('Photo appliquée localement');
        }
      } catch {
        setProductForm(prev => ({ ...prev, img: base64Data }));
        showToast('Photo appliquée localement');
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.onerror = () => {
      setIsUploading(false);
      showToast('Erreur lors de la lecture du fichier image');
    };
    reader.readAsDataURL(file);
  };

  const processMultipleImageFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (fileArray.length === 0) {
      showToast('Veuillez sélectionner des fichiers image valides');
      return;
    }

    setIsUploading(true);
    showToast(`Téléversement de ${fileArray.length} photo(s)...`);

    try {
      const newUrls: string[] = [];
      for (const file of fileArray) {
        try {
          const authHeaders = await getAuthHeaders();
          const uploadData = new FormData();
          uploadData.append('file', file);
          const res = await fetch('/api/upload', {
            method: 'POST',
            headers: authHeaders,
            body: uploadData
          });
          const json = await res.json();
          if (json.success && json.url) {
            newUrls.push(json.url);
          } else {
            const reader = new FileReader();
            const dataUrl = await new Promise<string>((resolve) => {
              reader.onload = () => resolve(reader.result as string);
              reader.readAsDataURL(file);
            });
            newUrls.push(dataUrl);
          }
        } catch {
          const reader = new FileReader();
          const dataUrl = await new Promise<string>((resolve) => {
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          });
          newUrls.push(dataUrl);
        }
      }

      setProductForm(prev => {
        const existing = (prev.images || []).filter(u => u !== '/images/hero-abaya-pink.jpg' || (prev.images || []).length > 1);
        const combined = [...existing, ...newUrls];
        return {
          ...prev,
          img: combined[0] || newUrls[0] || prev.img,
          images: combined.length ? combined : newUrls
        };
      });

      showToast(`✓ ${newUrls.length} photo(s) ajoutée(s) à la galerie !`);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processMultipleImageFiles(files);
    }
  };

  const handleDropImage = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processMultipleImageFiles(files);
    }
  };

  // Save Product
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.name.trim()) {
      showToast('Veuillez renseigner le nom du modèle');
      return;
    }

    const numericPrice = Number(productForm.price);
    if (productForm.price === '' || isNaN(numericPrice) || numericPrice <= 0) {
      showToast('Veuillez renseigner un prix valide (supérieur à 0 F CFA)');
      return;
    }

    setIsSaving(true);
    const parsedSizes = productForm.sizesText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const targetCat = categories.find(c => c.id === productForm.category);
    const catLabel = targetCat?.label || `${(targetCat?.name || productForm.category).toUpperCase()} · COLLECTION`;
    const defaultSizes = targetCat?.defaultSizes || ['Standard'];

    const payload = {
      id: productForm.id,
      name: productForm.name.trim(),
      category: productForm.category,
      cat: productForm.category,
      label: catLabel,
      catLabel: catLabel,
      price: Math.max(0, Math.round(numericPrice)),
      color: productForm.color.trim() || 'Noir',
      badge: productForm.badge,
      badges: productForm.badge,
      sizes: parsedSizes.length ? parsedSizes : defaultSizes,
      desc: productForm.desc.trim(),
      description: productForm.desc.trim(),
      detail: productForm.detail.trim(),
      img: Array.isArray(productForm.images) && productForm.images.length > 0 ? productForm.images[0] : (productForm.img || '/images/hero-abaya-pink.jpg'),
      image: Array.isArray(productForm.images) && productForm.images.length > 0 ? productForm.images[0] : (productForm.img || '/images/hero-abaya-pink.jpg'),
      images: Array.isArray(productForm.images) && productForm.images.length > 0 ? productForm.images : [productForm.img || '/images/hero-abaya-pink.jpg']
    };

    if (productModalMode === 'create') {
      await addProduct(payload);
    } else {
      await updateProduct(payload as Product);
    }

    setIsSaving(false);
    setIsProductModalOpen(false);
  };

  // Delete Product
  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    await deleteProduct(deletingProduct.id);
    setDeletingProduct(null);
  };

  // Save Settings
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('oumalya_store_settings', JSON.stringify(settings));
      showToast('Paramètres de la boutique enregistrés avec succès');
    } catch {
      showToast('Erreur lors de la sauvegarde');
    }
  };

  // Computed Unread Notifications
  const unreadOrders = useMemo(() => {
    const readSet = new Set(readOrderIds);
    return orders.filter(o => !readSet.has(o.id) && o.status === 'pending');
  }, [orders, readOrderIds]);

  // Computed KPIs & Stats
  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter(o => o.status === 'pending').length;
    const totalRevenue = orders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);
    const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    const abayasCount = products.filter(p => (p.category || p.cat) === 'abayas').length;
    const crocsCount = products.filter(p => (p.category || p.cat) === 'crocs').length;

    return {
      totalOrders,
      pendingOrders,
      totalRevenue,
      avgOrderValue,
      totalProducts: products.length,
      abayasCount,
      crocsCount
    };
  }, [orders, products]);

  // Dynamic 7-day revenue chart from real orders (no fake data)
  const chartData = useMemo(() => {
    const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    const now = new Date();
    const last7: { dayLabel: string; dayRevenue: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      const dayLabel = days[d.getDay()];
      const dayOrders = orders.filter(
        o => o.createdAt && o.createdAt.slice(0, 10) === dayKey && o.status !== 'cancelled'
      );
      const dayRevenue = dayOrders.reduce((sum, o) => sum + (o.total || 0), 0);
      last7.push({ dayLabel, dayRevenue });
    }
    const maxRev = Math.max(1, ...last7.map(x => x.dayRevenue));
    const points = last7.map((item, idx) => {
      const x = 30 + idx * 90;
      const y = item.dayRevenue > 0 ? 170 - (item.dayRevenue / maxRev) * 130 : 170;
      return { ...item, x, y };
    });
    const hasAnySales = orders.some(o => o.status !== 'cancelled' && (o.total || 0) > 0);
    return { points, hasAnySales, last7 };
  }, [orders]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const pCat = p.category || p.cat || 'abayas';
      const matchCat = categoryFilter === 'all' || pCat === categoryFilter;
      const q = productSearch.toLowerCase().trim();
      const matchSearch =
        !q ||
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.color && p.color.toLowerCase().includes(q)) ||
        (p.price !== undefined && p.price.toString().includes(q)) ||
        (p.id && p.id.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [products, categoryFilter, productSearch]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const matchStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const q = orderSearch.toLowerCase().trim();
      const fullName = `${o.customer.prenom} ${o.customer.nom}`.toLowerCase();
      const matchSearch =
        !q ||
        o.id.toLowerCase().includes(q) ||
        fullName.includes(q) ||
        o.customer.telephone.includes(q) ||
        o.customer.ville.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  // Status Helpers
  function getStatusLabel(status: Order['status']) {
    switch (status) {
      case 'pending': return 'En attente';
      case 'confirmed': return 'Confirmée';
      case 'shipping': return 'En livraison';
      case 'delivered': return 'Livrée';
      case 'cancelled': return 'Annulée';
    }
  }

  function getStatusBadge(status: Order['status']) {
    return (
      <span className={`status-pill ${status}`}>
        ● {getStatusLabel(status)}
      </span>
    );
  }

  // --- 1. LOADING / CHECKING STATE ---
  if (!isLoaded || adminStatus === 'loading' || adminStatus === 'checking') {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(145deg, #fefafb 0%, #fcf0f4 50%, #f8e4ec 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#120e10',
        fontFamily: "'DM Sans', sans-serif"
      }}>
        <div style={{
          width: '50px',
          height: '50px',
          border: '3px solid rgba(235, 92, 142, 0.2)',
          borderTopColor: '#eb5c8e',
          borderRadius: '50%',
          animation: 'spin 0.85s linear infinite',
          marginBottom: '20px',
          boxShadow: '0 4px 18px rgba(235, 92, 142, 0.2)'
        }} />
        <div style={{ textAlign: 'center' }}>
          <h2 style={{
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: '28px',
            letterSpacing: '11px',
            paddingLeft: '11px',
            color: '#120e10',
            margin: 0,
            fontWeight: 900
          }}>
            OUMALYA
          </h2>
          <div style={{
            fontSize: '11px',
            fontWeight: 800,
            letterSpacing: '5px',
            paddingLeft: '5px',
            color: '#eb5c8e',
            textTransform: 'uppercase',
            marginTop: '4px',
            marginBottom: '14px'
          }}>
            WORLD
          </div>
        </div>
        <p style={{ color: '#6e6268', fontSize: '13.5px', marginTop: '4px', fontWeight: 500 }}>
          {adminStatus === 'checking' ? 'Vérification des accès administrateur...' : 'Initialisation de l\'espace sécurisé...'}
        </p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // --- 2. UNAUTHENTICATED STATE (CLERK SIGN IN) ---
  if (!isSignedIn || adminStatus === 'unauthenticated') {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'radial-gradient(ellipse at 50% 0%, #fef8fa 0%, #faedf1 50%, #f7e4eb 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 20px',
        color: '#120e10',
        fontFamily: "'DM Sans', sans-serif"
      }}>
        {/* Brand Header matching official Oumalya logo */}
        <div style={{
          maxWidth: '460px',
          width: '100%',
          textAlign: 'center',
          marginBottom: '26px'
        }}>
          <Link href="/" style={{ textDecoration: 'none', display: 'inline-block' }}>
            <h1 style={{
              fontFamily: "Arial, Helvetica, sans-serif",
              fontSize: '34px',
              letterSpacing: '12px',
              paddingLeft: '12px',
              color: '#120e10',
              margin: '0 0 4px 0',
              fontWeight: 900,
              textTransform: 'uppercase'
            }}>
              OUMALYA
            </h1>
            <div style={{
              fontSize: '12px',
              fontWeight: 800,
              letterSpacing: '6px',
              paddingLeft: '6px',
              color: '#eb5c8e',
              textTransform: 'uppercase',
              marginBottom: '16px'
            }}>
              WORLD
            </div>
          </Link>

          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '11px',
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: '#eb5c8e',
            background: '#ffffff',
            border: '1.5px solid rgba(235, 92, 142, 0.35)',
            padding: '6px 18px',
            borderRadius: '999px',
            boxShadow: '0 4px 14px rgba(235, 92, 142, 0.1)',
            fontWeight: 700
          }}>
            <span style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: '#eb5c8e',
              boxShadow: '0 0 8px #eb5c8e'
            }} />
            Espace Administration Privé
          </div>

          <p style={{
            color: '#6e6268',
            fontSize: '13.5px',
            marginTop: '14px',
            lineHeight: 1.6,
            maxWidth: '420px',
            marginInline: 'auto',
            fontWeight: 400
          }}>
            Portail de gestion de la boutique Oumalya. Authentifiez-vous pour gérer le catalogue de produits, les stocks et les commandes.
          </p>
        </div>

        {/* Clerk Sign In Box */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          width: '100%',
          maxWidth: '440px'
        }}>
          <SignIn
            routing="hash"
            appearance={clerkOumalyaAppearance}
          />
        </div>

        {/* Return Button */}
        <div style={{
          marginTop: '26px',
          textAlign: 'center'
        }}>
          <Link
            href="/"
            style={{
              color: '#120e10',
              fontSize: '13.5px',
              fontWeight: 600,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 24px',
              borderRadius: '100px',
              border: '1.5px solid rgba(235, 92, 142, 0.35)',
              background: '#ffffff',
              transition: 'all 0.25s ease',
              boxShadow: '0 4px 14px rgba(18, 14, 16, 0.05)'
            }}
          >
            <span style={{ color: '#eb5c8e' }}>←</span>
            <span>Retour à la boutique publique</span>
          </Link>
        </div>

        {/* Specific Inline CSS for Clerk elements matching light luxury boutique */}
        <style>{`
          .cl-rootBox {
            width: 100% !important;
            max-width: 440px !important;
          }
          .cl-card {
            background: #ffffff !important;
            border: 1px solid rgba(235, 92, 142, 0.22) !important;
            box-shadow: 0 20px 45px rgba(235, 92, 142, 0.08), 0 4px 16px rgba(18, 14, 16, 0.04) !important;
            border-radius: 20px !important;
            padding: 34px 28px !important;
            color: #120e10 !important;
          }
          .cl-headerTitle {
            font-family: 'Playfair Display', Georgia, serif !important;
            color: #120e10 !important;
            font-size: 24px !important;
            font-weight: 700 !important;
          }
          .cl-headerSubtitle {
            color: #6e6268 !important;
            font-size: 13.5px !important;
            font-weight: 400 !important;
          }
          .cl-socialButtonsBlockButton {
            background: #ffffff !important;
            border: 1.5px solid #ede5e8 !important;
            color: #120e10 !important;
            border-radius: 12px !important;
            height: 48px !important;
            transition: all 0.2s ease !important;
          }
          .cl-socialButtonsBlockButton:hover {
            background: #fdf6f9 !important;
            border-color: #eb5c8e !important;
            transform: translateY(-1px) !important;
          }
          .cl-socialButtonsBlockButtonText {
            color: #120e10 !important;
            font-weight: 600 !important;
            font-size: 14px !important;
          }
          .cl-formFieldLabel {
            color: #120e10 !important;
            font-size: 13px !important;
            font-weight: 600 !important;
          }
          .cl-formFieldInput {
            background: #fdfafb !important;
            border: 1.5px solid #ede5e8 !important;
            color: #120e10 !important;
            border-radius: 10px !important;
            font-size: 14px !important;
            height: 44px !important;
          }
          .cl-formFieldInput:focus {
            border-color: #eb5c8e !important;
            background: #ffffff !important;
            box-shadow: 0 0 0 3px rgba(235, 92, 142, 0.2) !important;
          }
          .cl-formButtonPrimary {
            background: linear-gradient(135deg, #eb5c8e 0%, #d8487d 100%) !important;
            border: none !important;
            color: #ffffff !important;
            font-weight: 600 !important;
            border-radius: 100px !important;
            height: 46px !important;
            font-size: 14px !important;
            box-shadow: 0 6px 18px rgba(235, 92, 142, 0.35) !important;
            transition: all 0.2s ease !important;
          }
          .cl-formButtonPrimary:hover {
            background: linear-gradient(135deg, #f06999 0%, #e05286 100%) !important;
            box-shadow: 0 8px 24px rgba(235, 92, 142, 0.5) !important;
            transform: translateY(-1px) !important;
          }
          .cl-dividerLine {
            background: #ede5e8 !important;
          }
          .cl-dividerText {
            color: #92848c !important;
            font-size: 11.5px !important;
            letter-spacing: 0.1em !important;
          }

          /* COMPLETELY HIDE: Footer, Sign up link, Secured by clerk, Development mode */
          .cl-footer,
          .cl-footerAction,
          .cl-footerActionText,
          .cl-footerActionLink,
          .cl-footerPages,
          .cl-footerPagesLink,
          .cl-devModeBadge,
          .cl-internal-b3fm6y,
          .cl-internal-1dauvpw,
          .cl-internal-1502444,
          [class*="footerAction"],
          [class*="footerPages"],
          [class*="devModeBadge"],
          [class*="developmentMode"] {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            max-height: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            opacity: 0 !important;
            pointer-events: none !important;
            overflow: hidden !important;
          }
        `}</style>
      </div>
    );
  }

  // --- 3. REJECTED STATE (MAX 2 ADMINS ENFORCED) ---
  if (adminStatus === 'rejected') {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'radial-gradient(ellipse at 50% 0%, #fef8fa 0%, #faedf1 50%, #f7e4eb 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '36px 20px',
        color: '#120e10',
        fontFamily: "'DM Sans', sans-serif"
      }}>
        <div style={{
          maxWidth: '520px',
          width: '100%',
          background: '#ffffff',
          borderRadius: '22px',
          border: '1.5px solid rgba(220, 53, 69, 0.3)',
          padding: '40px 32px',
          textAlign: 'center',
          boxShadow: '0 20px 50px rgba(220, 53, 69, 0.08), 0 4px 16px rgba(18, 14, 16, 0.04)'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: '#fff0f3',
            border: '1.5px solid rgba(220, 53, 69, 0.35)',
            color: '#dc3545',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '28px',
            margin: '0 auto 18px auto',
            boxShadow: '0 4px 16px rgba(220, 53, 69, 0.15)'
          }}>
            🔒
          </div>

          <h2 style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            fontSize: '26px',
            color: '#120e10',
            margin: '0 0 8px 0',
            fontWeight: 700
          }}>
            Accès Administrateur Refusé
          </h2>

          <div style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.2em',
            color: '#dc3545',
            textTransform: 'uppercase',
            marginBottom: '16px'
          }}>
            Limite de 2 Administrateurs Atteinte
          </div>

          <p style={{ color: '#554a50', fontSize: '14px', lineHeight: 1.6, margin: '0 0 20px 0' }}>
            {adminErrorMsg || "La limite des 2 administrateurs Oumalya autorisés a été atteinte pour ce compte."}
          </p>

          <div style={{
            background: '#fcf8fa',
            padding: '14px 18px',
            borderRadius: '12px',
            fontSize: '13px',
            color: '#6e6268',
            marginBottom: '26px',
            border: '1px solid #ede5e8',
            textAlign: 'left'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ color: '#8b7f86' }}>Compte connecté :</span>
              <strong style={{ color: '#120e10' }}>{user?.primaryEmailAddress?.emailAddress || user?.id}</strong>
            </div>
            <div style={{ fontSize: '12px', color: '#8b7f86' }}>
              Seuls les 2 premiers administrateurs enregistrés peuvent accéder aux outils de gestion de la boutique Oumalya.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <SignOutButton>
              <button style={{
                background: 'linear-gradient(135deg, #eb5c8e 0%, #d8487d 100%)',
                color: '#fff',
                border: 'none',
                padding: '12px 24px',
                borderRadius: '100px',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: '0 4px 16px rgba(235, 92, 142, 0.3)'
              }}>
                Se déconnecter
              </button>
            </SignOutButton>

            <Link
              href="/"
              style={{
                background: '#ffffff',
                color: '#120e10',
                border: '1.5px solid #ede5e8',
                padding: '12px 24px',
                borderRadius: '100px',
                fontWeight: 600,
                fontSize: '13px',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              Retour à la boutique
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MAIN DASHBOARD LAYOUT ====================
  return (
    <div className="oumalya-admin">
      {/* SIDEBAR */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-title">OUMALYA</span>
            <span className="brand-sub">HAUTE COUTURE & BOUTIQUE</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setActiveTab('dashboard'); setSidebarOpen(false); }}
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            Tableau de bord
          </button>

          <button
            className={`nav-item ${activeTab === 'products' ? 'active' : ''}`}
            onClick={() => { setActiveTab('products'); setSidebarOpen(false); }}
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            Catalogue Produits
            <span className="nav-badge">{products.length}</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'categories' ? 'active' : ''}`}
            onClick={() => { setActiveTab('categories'); setSidebarOpen(false); }}
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            Catégories
            <span className="nav-badge">{categories.length}</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => { setActiveTab('orders'); setSidebarOpen(false); }}
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            Commandes
            {unreadOrders.length > 0 && (
              <span className="nav-badge" style={{ background: '#d82b4f', color: '#fff' }}>
                {unreadOrders.length}
              </span>
            )}
          </button>

          <button
            className={`nav-item ${activeTab === 'homepage' ? 'active' : ''}`}
            onClick={() => { setActiveTab('homepage'); setSidebarOpen(false); }}
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Visuels Accueil
          </button>

          <button
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => { setActiveTab('settings'); setSidebarOpen(false); }}
          >
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Paramètres Boutique
          </button>

          <div style={{ marginTop: 'auto', paddingTop: '20px' }}>
            <Link
              href="/"
              target="_blank"
              className="btn btn-outline"
              style={{ width: '100%', fontSize: '12px', justifyContent: 'center' }}
            >
              Voir la boutique ↗
            </Link>
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <UserButton />
              <div className="user-meta" style={{ minWidth: 0, overflow: 'hidden' }}>
                <strong style={{ fontSize: '13px', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {user?.fullName || user?.firstName || 'Admin Oumalya'}
                </strong>
                <span style={{ fontSize: '11px', color: '#d4af37', fontWeight: 600, display: 'block' }}>
                  ⭐ Admin #{adminData?.admin_slot || 1} / {adminData?.max_admins || 2}
                </span>
                <small style={{ fontSize: '10px', color: 'var(--muted)', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {user?.primaryEmailAddress?.emailAddress}
                </small>
              </div>
            </div>
            <Link
              href="/"
              title="Voir la boutique publique"
              style={{
                color: 'var(--muted)',
                padding: '6px',
                display: 'inline-flex',
                borderRadius: '6px',
                background: 'rgba(255,255,255,0.05)'
              }}
            >
              <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </Link>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="admin-main-wrap">
        {/* TOPBAR */}
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{
                display: 'inline-flex',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '6px'
              }}
            >
              <svg width="22" height="22" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <h1 className="topbar-title">
              {activeTab === 'dashboard' && 'Tableau de bord exécutif'}
              {activeTab === 'products' && 'Gestion du catalogue produits'}
              {activeTab === 'categories' && 'Gestion des Catégories & Visuels de Référence'}
              {activeTab === 'orders' && 'Commandes & Suivi livraisons'}
              {activeTab === 'homepage' && 'Personnalisation des visuels de l\'accueil'}
              {activeTab === 'settings' && 'Configuration de la boutique'}
            </h1>
          </div>

          <div className="topbar-actions">
            {/* NOTIFICATION BELL */}
            <div className="notif-wrapper">
              <button
                type="button"
                className={`notif-bell-btn ${unreadOrders.length > 0 ? 'has-new' : ''}`}
                onClick={() => setNotifOpen(!notifOpen)}
                title={unreadOrders.length > 0 ? `${unreadOrders.length} nouvelle(s) commande(s)` : 'Notifications de commande'}
              >
                <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                {unreadOrders.length > 0 && (
                  <span className="notif-badge">
                    {unreadOrders.length}
                  </span>
                )}
              </button>

              {/* NOTIFICATION DROPDOWN */}
              {notifOpen && (
                <div className="notif-dropdown">
                  <div className="notif-header">
                    <div className="notif-title">
                      <span>🔔</span> Nouvelles Commandes ({unreadOrders.length})
                    </div>
                    {unreadOrders.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ fontSize: '11px', padding: '3px 8px' }}
                        onClick={markAllAsRead}
                      >
                        Tout marquer lu
                      </button>
                    )}
                  </div>

                  <div className="notif-body">
                    {orders.slice(0, 8).map(o => {
                      const isUnread = !readOrderIds.includes(o.id) && o.status === 'pending';
                      return (
                        <div
                          key={o.id}
                          className={`notif-item ${isUnread ? 'unread' : ''}`}
                          onClick={() => handleSelectNotifOrder(o)}
                        >
                          <div className="notif-item-top">
                            <span className="notif-customer">
                              {isUnread && <span style={{ color: 'var(--pink)', marginRight: '5px' }}>●</span>}
                              {o.customer.prenom} {o.customer.nom}
                            </span>
                            <span className="notif-time">
                              {new Date(o.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div className="notif-location">
                            📍 <strong>Lieu :</strong> {o.customer.ville}
                            {o.customer.adresse && o.customer.adresse !== o.customer.ville ? ` — ${o.customer.adresse}` : ''}
                          </div>

                          <div className="notif-item-bottom">
                            <span className="notif-total">{formatPrice(o.total)}</span>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              style={{ padding: '3px 8px', fontSize: '11px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                openWhatsAppCustomer(o);
                              }}
                            >
                              WhatsApp
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {orders.length === 0 && (
                      <div style={{ padding: '30px 20px', textAlign: 'center', color: 'var(--muted)', fontSize: '12.5px' }}>
                        Aucune commande reçue pour le moment.
                      </div>
                    )}
                  </div>

                  <div className="notif-footer">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ width: '100%', fontSize: '12px' }}
                      onClick={() => {
                        setActiveTab('orders');
                        setNotifOpen(false);
                      }}
                    >
                      Voir toutes les commandes ({orders.length}) →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {activeTab === 'products' && (
              <button onClick={openCreateProduct} className="btn btn-primary">
                + Ajouter un produit
              </button>
            )}

            {activeTab === 'categories' && (
              <button onClick={openCreateCategory} className="btn btn-primary">
                + Nouvelle Catégorie
              </button>
            )}

            {activeTab === 'orders' && (
              <button onClick={fetchOrders} className="btn btn-outline" disabled={isLoadingOrders}>
                {isLoadingOrders ? 'Actualisation...' : '↻ Rafraîchir'}
              </button>
            )}

            {activeTab === 'homepage' && (
              <button
                type="button"
                onClick={() => handleSaveHomeVisuals()}
                className="btn btn-primary"
                disabled={isSavingHome}
              >
                {isSavingHome ? 'Enregistrement...' : '💾 Enregistrer les visuels'}
              </button>
            )}

            <button onClick={handleLogout} className="btn btn-outline btn-sm">
              Déconnexion
            </button>
          </div>
        </header>

        {/* CONTENT TABS */}
        <main className="admin-content-area">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div>
              {/* KPI Cards */}
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-header">
                    <span className="kpi-label">Chiffre d&apos;Affaires</span>
                    <span className="kpi-icon">💰</span>
                  </div>
                  <div className="kpi-value">{formatPrice(stats.totalRevenue)}</div>
                  <div className="kpi-sub">
                    {stats.totalRevenue > 0 ? (
                      <span className="kpi-trend">↑ En activité · Total cumulé</span>
                    ) : (
                      'En attente de commandes réelles'
                    )}
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-header">
                    <span className="kpi-label">Commandes</span>
                    <span className="kpi-icon">📦</span>
                  </div>
                  <div className="kpi-value">{stats.totalOrders}</div>
                  <div className="kpi-sub">
                    {stats.pendingOrders > 0 ? (
                      <span style={{ color: '#d82b4f', fontWeight: 700 }}>
                        {stats.pendingOrders} à traiter
                      </span>
                    ) : stats.totalOrders > 0 ? (
                      'Toutes traitées'
                    ) : (
                      'Aucune commande reçue'
                    )}
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-header">
                    <span className="kpi-label">Articles en vente</span>
                    <span className="kpi-icon">👗</span>
                  </div>
                  <div className="kpi-value">{stats.totalProducts}</div>
                  <div className="kpi-sub">
                    {categories.length > 0
                      ? categories.map(c => `${products.filter(p => (p.category || p.cat) === c.id).length} ${c.name}`).join(' · ')
                      : `${stats.totalProducts} articles`}
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-header">
                    <span className="kpi-label">Panier Moyen</span>
                    <span className="kpi-icon">✨</span>
                  </div>
                  <div className="kpi-value">{formatPrice(stats.avgOrderValue)}</div>
                  <div className="kpi-sub">
                    {stats.totalOrders > 0 ? 'Par commande client' : 'En attente de ventes'}
                  </div>
                </div>
              </div>

              {/* Grid: Revenue Chart + Category Breakdown */}
              <div className="dashboard-grid">
                {/* Real Dynamic Revenue Chart */}
                <div className="panel-card">
                  <div className="panel-header">
                    <div>
                      <h3 className="panel-title">Tendance des Ventes (F CFA)</h3>
                      <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--muted)' }}>
                        Progression réelle des ventes sur les 7 derniers jours
                      </p>
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--pink)' }}>
                      Derniers 7 jours
                    </span>
                  </div>

                  {!chartData.hasAnySales ? (
                    <div style={{
                      height: '220px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textAlign: 'center',
                      color: 'var(--muted)',
                      padding: '20px'
                    }}>
                      <div style={{ fontSize: '32px', marginBottom: '8px' }}>📈</div>
                      <p style={{ margin: 0, fontSize: '13.5px', fontWeight: 600, color: 'var(--ink)' }}>
                        Aucune vente enregistrée pour le moment
                      </p>
                      <span style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px', maxWidth: '320px' }}>
                        La courbe d&apos;évolution des ventes se tracera automatiquement dès vos premières commandes réelles.
                      </span>
                    </div>
                  ) : (
                    <div className="chart-wrap">
                      <svg className="chart-svg" viewBox="0 0 600 200" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#eb5c8e" stopOpacity="0.4" />
                            <stop offset="100%" stopColor="#eb5c8e" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        <line x1="0" y1="50" x2="600" y2="50" stroke="#f2ecee" strokeDasharray="4" />
                        <line x1="0" y1="100" x2="600" y2="100" stroke="#f2ecee" strokeDasharray="4" />
                        <line x1="0" y1="150" x2="600" y2="150" stroke="#f2ecee" strokeDasharray="4" />

                        <polygon
                          className="chart-area"
                          points={`30,190 ${chartData.points.map(p => `${p.x},${p.y}`).join(' ')} 570,190`}
                        />

                        <polyline
                          className="chart-line"
                          points={chartData.points.map(p => `${p.x},${p.y}`).join(' ')}
                        />

                        {chartData.points.map((p, idx) => (
                          <circle key={idx} cx={p.x} cy={p.y} className="chart-dot">
                            <title>{`${p.dayLabel}: ${formatPrice(p.dayRevenue)}`}</title>
                          </circle>
                        ))}
                      </svg>

                      <div className="chart-labels">
                        {chartData.points.map((p, idx) => (
                          <span key={idx}>{p.dayLabel}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Categories & Fast Actions */}
                <div className="panel-card">
                  <div className="panel-header">
                    <h3 className="panel-title">Répartition Collections</h3>
                  </div>

                  {categories.map((c, idx) => {
                    const cCount = products.filter(p => (p.category || p.cat) === c.id).length;
                    const pct = Math.round((cCount / Math.max(1, stats.totalProducts)) * 100);
                    const colors = ['#eb5c8e', '#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
                    const color = colors[idx % colors.length];
                    return (
                      <div key={c.id} className="progress-row">
                        <div className="progress-info">
                          <span>{c.icon ? `${c.icon} ` : ''}{c.name}</span>
                          <span>{cCount} réf. ({pct}%)</span>
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{ width: `${pct}%`, background: color }}
                          />
                        </div>
                      </div>
                    );
                  })}

                  <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--stroke-light)' }}>
                    <h4 style={{ fontSize: '13px', fontWeight: 700, margin: '0 0 12px' }}>
                      Raccourcis Directs
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        onClick={openCreateProduct}
                        className="btn btn-outline"
                        style={{ justifyContent: 'flex-start', fontSize: '12px' }}
                      >
                        + Créer un nouveau produit
                      </button>
                      <button
                        onClick={() => setActiveTab('orders')}
                        className="btn btn-outline"
                        style={{ justifyContent: 'flex-start', fontSize: '12px' }}
                      >
                        📦 Voir toutes les commandes ({stats.totalOrders})
                      </button>
                      <button
                        onClick={() => setActiveTab('settings')}
                        className="btn btn-outline"
                        style={{ justifyContent: 'flex-start', fontSize: '12px' }}
                      >
                        ⚙️ Modifier les tarifs de livraison
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Orders Overview */}
              <div className="panel-card">
                <div className="panel-header">
                  <div>
                    <h3 className="panel-title">Dernières Commandes Clients</h3>
                    <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--muted)' }}>
                      Accédez aux coordonnées et contactez les clientes en un clic sur WhatsApp
                    </p>
                  </div>
                  <button onClick={() => setActiveTab('orders')} className="btn btn-outline btn-sm">
                    Gérer toutes les commandes →
                  </button>
                </div>

                <div className="data-table-card" style={{ boxShadow: 'none', border: 'none' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>N° Commande</th>
                        <th>Cliente</th>
                        <th>Téléphone</th>
                        <th>Lieu de livraison</th>
                        <th>Articles</th>
                        <th>Total</th>
                        <th>Statut</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 5).map(o => (
                        <tr key={o.id}>
                          <td>
                            <strong>{o.id}</strong>
                            <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                              {new Date(o.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                            </div>
                          </td>
                          <td>
                            <strong>{o.customer.prenom} {o.customer.nom}</strong>
                          </td>
                          <td>
                            <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{o.customer.telephone}</span>
                          </td>
                          <td>
                            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--ink)' }}>
                              📍 {o.customer.ville}
                            </div>
                            {o.customer.adresse && o.customer.adresse !== o.customer.ville && (
                              <div style={{ fontSize: '11px', color: 'var(--muted)' }}>{o.customer.adresse}</div>
                            )}
                          </td>
                          <td>
                            {o.items.map(it => `${it.qty}x ${it.name}`).join(', ')}
                          </td>
                          <td>
                            <strong style={{ color: 'var(--pink)' }}>{formatPrice(o.total)}</strong>
                          </td>
                          <td>
                            {getStatusBadge(o.status)}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              onClick={() => openWhatsAppCustomer(o)}
                              className="btn btn-success btn-sm"
                              title="Ouvrir WhatsApp avec message personnalisé"
                            >
                              WhatsApp
                            </button>
                          </td>
                        </tr>
                      ))}
                      {orders.length === 0 && (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: 'var(--muted)' }}>
                            Aucune commande enregistrée pour le moment.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS */}
          {activeTab === 'products' && (
            <div>
              {/* Toolbar */}
              <div className="toolbar-card">
                <div className="search-box">
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Rechercher par nom, couleur, prix..."
                    value={productSearch}
                    onChange={e => setProductSearch(e.target.value)}
                  />
                </div>

                <div className="filter-pills">
                  <button
                    className={`filter-pill ${categoryFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setCategoryFilter('all')}
                  >
                    Tous ({products.length})
                  </button>
                  {categories.map(c => {
                    const count = products.filter(p => (p.category || p.cat) === c.id).length;
                    return (
                      <button
                        key={c.id}
                        className={`filter-pill ${categoryFilter === c.id ? 'active' : ''}`}
                        onClick={() => setCategoryFilter(c.id)}
                      >
                        {c.icon ? `${c.icon} ` : ''}{c.name} ({count})
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => setActiveTab('categories')}
                    className="btn btn-outline"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    title="Ajouter ou gérer des catégories de produits"
                  >
                    🏷️ Catégories ({categories.length})
                  </button>

                  <button onClick={openCreateProduct} className="btn btn-primary">
                    + Ajouter un produit
                  </button>
                </div>
              </div>

              {/* Products Table */}
              <div className="data-table-card">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Catégorie</th>
                      <th>Prix unitaire</th>
                      <th>Couleur</th>
                      <th>Tailles</th>
                      <th>Badge</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map(p => (
                      <tr key={p.id}>
                        <td>
                          <div
                            className="product-cell"
                            onClick={() => openEditProduct(p)}
                            style={{ cursor: 'pointer' }}
                            title="Cliquez pour changer la photo ou modifier ce produit"
                          >
                            <img src={p.img || p.image} alt={p.name} className="product-thumb" />
                            <div>
                              <strong style={{ display: 'block', fontSize: '13.5px' }}>{p.name}</strong>
                              <span style={{ fontSize: '11px', color: 'var(--muted)' }}>ID: {p.id}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <select
                            value={p.category || p.cat || categories[0]?.id || 'abayas'}
                            onChange={e => {
                              const newCatId = e.target.value;
                              const targetCat = categories.find(c => c.id === newCatId);
                              updateProduct({
                                id: p.id,
                                category: newCatId,
                                cat: newCatId,
                                label: targetCat?.label || `${(targetCat?.name || newCatId).toUpperCase()} · COLLECTION`,
                                catLabel: targetCat?.label || `${(targetCat?.name || newCatId).toUpperCase()} · COLLECTION`,
                                sizes: targetCat?.defaultSizes || ['Standard']
                              });
                            }}
                            style={{
                              padding: '5px 10px',
                              borderRadius: '8px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              border: '1px solid var(--stroke)',
                              background: '#fdf7f9',
                              color: 'var(--ink)',
                              cursor: 'pointer'
                            }}
                            title="Changer rapidement la catégorie de ce produit"
                          >
                            {categories.map(c => (
                              <option key={c.id} value={c.id}>
                                {c.icon ? `${c.icon} ` : ''}{c.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <strong style={{ color: 'var(--pink)', fontSize: '14px' }}>
                            {formatPrice(p.price)}
                          </strong>
                        </td>
                        <td>{p.color || 'Noir'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                            {Array.isArray(p.sizes) ? p.sizes.map(s => (
                              <span
                                key={s}
                                style={{
                                  fontSize: '10.5px',
                                  padding: '2px 6px',
                                  background: '#f2ecee',
                                  borderRadius: '4px',
                                  fontWeight: 600
                                }}
                              >
                                {s}
                              </span>
                            )) : 'Standard'}
                          </div>
                        </td>
                        <td>
                          {p.badge || p.badges ? (
                            <span style={{
                              fontSize: '11px',
                              padding: '2px 8px',
                              background: '#fef1f5',
                              color: 'var(--pink)',
                              borderRadius: '100px',
                              fontWeight: 700
                            }}>
                              {p.badge || p.badges}
                            </span>
                          ) : '—'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              onClick={() => openEditProduct(p)}
                              className="btn btn-outline btn-sm"
                              title="Modifier la photo ou les détails de ce modèle"
                            >
                              📷 Modifier
                            </button>
                            <button
                              onClick={() => setDeletingProduct(p)}
                              className="btn btn-danger btn-sm"
                              title="Supprimer définitivement"
                            >
                              Supprimer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredProducts.length === 0 && (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
                          Aucun produit ne correspond à votre recherche.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

                    {/* TAB 2.5: CATEGORIES */}
          {activeTab === 'categories' && (
            <div>
              {/* Toolbar & Search */}
              <div className="toolbar-card">
                <div className="search-box">
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Filtrer les catégories par nom, slug..."
                    value={catSearch}
                    onChange={e => setCatSearch(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <button onClick={openCreateCategory} className="btn btn-primary">
                    + Nouvelle Catégorie
                  </button>
                </div>
              </div>

              {/* Stats Summary Cards */}
              <div className="kpi-grid" style={{ marginBottom: '24px' }}>
                <div className="kpi-card">
                  <div className="kpi-label">Catégories Actives</div>
                  <div className="kpi-value" style={{ color: 'var(--pink)' }}>{categories.length}</div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>Visibles dans la boutique & menus</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">Produits Rattachés</div>
                  <div className="kpi-value">{products.length}</div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>Répartis sur l'ensemble des univers</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">Images de Référence</div>
                  <div className="kpi-value" style={{ color: '#2e7d32' }}>
                    {categories.filter(c => c.image).length} / {categories.length}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>Bannières & vignettes personnalisées</div>
                </div>
              </div>

              {/* Categories Cards Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                  gap: '20px'
                }}
              >
                {categories
                  .filter(c => {
                    if (!catSearch.trim()) return true;
                    const q = catSearch.toLowerCase().trim();
                    return (
                      c.name.toLowerCase().includes(q) ||
                      c.id.toLowerCase().includes(q) ||
                      (c.label && c.label.toLowerCase().includes(q))
                    );
                  })
                  .map(c => {
                    const count = products.filter(p => (p.category || p.cat) === c.id).length;
                    const catImg = c.image || (c.id === 'crocs' ? '/images/category-crocs.jpg' : '/images/category-abayas.jpg');
                    return (
                      <div
                        key={c.id}
                        className="panel-card"
                        style={{
                          padding: 0,
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          borderRadius: '16px',
                          border: '1px solid var(--stroke-light)',
                          transition: 'transform 0.2s ease, box-shadow 0.2s ease'
                        }}
                      >
                        {/* Reference Image Container */}
                        <div
                          style={{
                            height: '190px',
                            position: 'relative',
                            background: '#f5eff2',
                            overflow: 'hidden'
                          }}
                        >
                          <img
                            src={catImg}
                            alt={c.name}
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              display: 'block'
                            }}
                          />
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background: 'linear-gradient(to top, rgba(18, 14, 16, 0.75) 0%, rgba(18, 14, 16, 0.1) 60%, transparent 100%)'
                            }}
                          />

                          {/* Top Badges */}
                          <div
                            style={{
                              position: 'absolute',
                              top: '12px',
                              left: '12px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              background: 'rgba(255, 255, 255, 0.92)',
                              backdropFilter: 'blur(8px)',
                              padding: '4px 10px',
                              borderRadius: '100px',
                              fontSize: '12px',
                              fontWeight: 700,
                              color: '#120e10',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                            }}
                          >
                            <span>{c.icon || '🏷️'}</span>
                            <span>{c.name}</span>
                          </div>

                          <div
                            style={{
                              position: 'absolute',
                              top: '12px',
                              right: '12px',
                              background: 'rgba(18, 14, 16, 0.75)',
                              backdropFilter: 'blur(6px)',
                              color: '#ffffff',
                              padding: '4px 10px',
                              borderRadius: '100px',
                              fontSize: '11px',
                              fontWeight: 600
                            }}
                          >
                            {count} modèle{count > 1 ? 's' : ''}
                          </div>

                          {/* Quick Change Reference Image Button */}
                          <div style={{ position: 'absolute', bottom: '12px', right: '12px' }}>
                            <input
                              type="file"
                              accept="image/*"
                              id={`quick-cat-img-${c.id}`}
                              style={{ display: 'none' }}
                              onChange={e => {
                                const file = e.target.files?.[0];
                                if (file) handleQuickChangeCatImage(c, file);
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => document.getElementById(`quick-cat-img-${c.id}`)?.click()}
                              className="btn btn-sm"
                              style={{
                                background: 'rgba(255, 255, 255, 0.95)',
                                color: '#120e10',
                                border: 'none',
                                boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                padding: '5px 12px',
                                borderRadius: '100px'
                              }}
                              title="Changer l'image de référence pour cette catégorie"
                            >
                              📷 Changer l'image
                            </button>
                          </div>
                        </div>

                        {/* Card Content */}
                        <div style={{ padding: '18px 20px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                          <div style={{ marginBottom: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                              <h3 style={{ margin: 0, fontSize: '17px', color: 'var(--ink)', fontWeight: 700 }}>
                                {c.name}
                              </h3>
                              <span
                                style={{
                                  fontSize: '11px',
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  background: '#fcf0f4',
                                  color: 'var(--pink)',
                                  fontWeight: 600
                                }}
                              >
                                {c.id}
                              </span>
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
                              {c.label || `${c.name.toUpperCase()} · COLLECTION`}
                            </div>
                          </div>

                          {/* Suggested sizes preview */}
                          <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--stroke-light)' }}>
                            <div style={{ fontSize: '11.5px', color: 'var(--muted)', marginBottom: '6px' }}>
                              Tailles par défaut :
                            </div>
                            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                              {(c.defaultSizes || ['Standard']).map(s => (
                                <span
                                  key={s}
                                  style={{
                                    fontSize: '11px',
                                    padding: '2px 7px',
                                    borderRadius: '5px',
                                    background: '#f5eff2',
                                    color: 'var(--ink)'
                                  }}
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Actions Footer */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              marginTop: '16px',
                              paddingTop: '14px',
                              borderTop: '1px solid var(--stroke-light)'
                            }}
                          >
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => openEditCategory(c)}
                                className="btn btn-outline btn-sm"
                                style={{ fontSize: '12px', padding: '6px 12px' }}
                              >
                                ✏️ Modifier
                              </button>
                              <Link
                                href={`/boutique?categorie=${c.id}`}
                                target="_blank"
                                className="btn btn-outline btn-sm"
                                style={{ fontSize: '12px', padding: '6px 10px' }}
                                title="Voir cette collection dans la boutique publique"
                              >
                                👁️ Boutique
                              </Link>
                            </div>

                            <button
                              type="button"
                              onClick={async () => {
                                const nextAvail = c.available === false ? true : false;
                                await updateCategory({ ...c, available: nextAvail });
                                showToast(
                                  nextAvail
                                    ? `Catégorie "${c.name}" marquée comme DISPONIBLE`
                                    : `Catégorie "${c.name}" marquée comme INDISPONIBLE`
                                );
                              }}
                              className="btn btn-sm"
                              style={{
                                fontSize: '12px',
                                padding: '6px 10px',
                                background: c.available === false ? '#fff1f2' : '#ecfdf5',
                                color: c.available === false ? '#be123c' : '#047857',
                                border: c.available === false ? '1px solid #fecdd3' : '1px solid #a7f3d0',
                                fontWeight: 600
                              }}
                              title={c.available === false ? 'Rendre cette catégorie disponible à la vente' : 'Rendre cette catégorie indisponible'}
                            >
                              {c.available === false ? '🔴 Indisponible' : '🟢 Disponible'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const confirmMsg = count > 0
                                  ? `Voulez-vous vraiment supprimer la catégorie "${c.name}" ?\n\nElle contient actuellement ${count} produit(s). Ces produits ne figureront plus dans cette catégorie.`
                                  : `Voulez-vous vraiment supprimer la catégorie "${c.name}" ?`;
                                if (confirm(confirmMsg)) {
                                  deleteCategory(c.id);
                                }
                              }}
                              className="btn btn-danger btn-sm"
                              style={{ fontSize: '12px', padding: '6px 10px' }}
                              title="Supprimer la catégorie"
                            >
                              🗑️ Supprimer
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {categories.length === 0 && (
                <div className="panel-card" style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--muted)' }}>
                  <p style={{ fontSize: '16px', margin: '0 0 16px' }}>Aucune catégorie configurée.</p>
                  <button onClick={openCreateCategory} className="btn btn-primary">
                    + Créer votre première catégorie
                  </button>
                </div>
              )}
            </div>
          )}

{/* TAB 3: ORDERS */}
          {activeTab === 'orders' && (
            <div>
              {/* Orders Toolbar */}
              <div className="toolbar-card">
                <div className="search-box">
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Rechercher par cliente, téléphone, ville..."
                    value={orderSearch}
                    onChange={e => setOrderSearch(e.target.value)}
                  />
                </div>

                <div className="filter-pills">
                  <button
                    className={`filter-pill ${orderStatusFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setOrderStatusFilter('all')}
                  >
                    Toutes ({orders.length})
                  </button>
                  <button
                    className={`filter-pill ${orderStatusFilter === 'pending' ? 'active' : ''}`}
                    onClick={() => setOrderStatusFilter('pending')}
                  >
                    En attente ({orders.filter(o => o.status === 'pending').length})
                  </button>
                  <button
                    className={`filter-pill ${orderStatusFilter === 'confirmed' ? 'active' : ''}`}
                    onClick={() => setOrderStatusFilter('confirmed')}
                  >
                    Confirmées ({orders.filter(o => o.status === 'confirmed').length})
                  </button>
                  <button
                    className={`filter-pill ${orderStatusFilter === 'shipping' ? 'active' : ''}`}
                    onClick={() => setOrderStatusFilter('shipping')}
                  >
                    En livraison ({orders.filter(o => o.status === 'shipping').length})
                  </button>
                  <button
                    className={`filter-pill ${orderStatusFilter === 'delivered' ? 'active' : ''}`}
                    onClick={() => setOrderStatusFilter('delivered')}
                  >
                    Livrées ({orders.filter(o => o.status === 'delivered').length})
                  </button>
                </div>
              </div>

              {/* Orders Table */}
              <div className="data-table-card">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Réf. Commande</th>
                      <th>Date</th>
                      <th>Cliente & Contact</th>
                      <th>Lieu & Adresse de livraison</th>
                      <th>Articles commandés</th>
                      <th>Total</th>
                      <th>Statut</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map(o => (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.id}</strong>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                          {new Date(o.createdAt).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        <td>
                          <strong>{o.customer.prenom} {o.customer.nom}</strong>
                          <div style={{ fontSize: '12px', fontFamily: 'monospace', color: 'var(--pink)', fontWeight: 600 }}>
                            {o.customer.telephone}
                          </div>
                        </td>
                        <td style={{ maxWidth: '240px' }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--ink)' }}>
                            📍 {o.customer.ville}
                          </div>
                          {o.customer.adresse && o.customer.adresse !== o.customer.ville && (
                            <div style={{ fontSize: '11.5px', color: 'var(--muted)', marginTop: '2px' }}>
                              {o.customer.adresse}
                            </div>
                          )}
                          {o.customer.note && (
                            <div style={{ fontSize: '11px', color: '#b78103', background: '#fff8e6', padding: '2px 6px', borderRadius: '4px', marginTop: '4px', display: 'inline-block' }}>
                              Note : {o.customer.note}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            {o.items.map((it, idx) => (
                              <div key={idx} style={{ fontSize: '12px' }}>
                                • <strong>{it.qty}x</strong> {it.name} <span style={{ color: 'var(--muted)' }}>({it.size})</span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--pink)', fontSize: '14px' }}>
                            {formatPrice(o.total)}
                          </div>
                          <div style={{ fontSize: '10.5px', color: 'var(--muted)' }}>
                            Frais livr. à convenir
                          </div>
                        </td>
                        <td>
                          <select
                            value={o.status}
                            onChange={e => handleUpdateOrderStatus(o.id, e.target.value as Order['status'])}
                            style={{
                              padding: '5px 8px',
                              borderRadius: '8px',
                              border: '1px solid var(--stroke)',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              background: '#fff',
                              cursor: 'pointer'
                            }}
                          >
                            <option value="pending">En attente</option>
                            <option value="confirmed">Confirmée</option>
                            <option value="shipping">En livraison</option>
                            <option value="delivered">Livrée</option>
                            <option value="cancelled">Annulée</option>
                          </select>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            onClick={() => openWhatsAppCustomer(o)}
                            className="btn btn-success btn-sm"
                            title="Ouvrir la discussion WhatsApp avec message complet"
                          >
                            WhatsApp
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredOrders.length === 0 && (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
                          Aucune commande trouvée.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: HOMEPAGE VISUALS */}
          {activeTab === 'homepage' && (
            <div style={{ maxWidth: '1000px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
              {/* Header card / Intro */}
              <div className="panel-card" style={{ background: 'linear-gradient(135deg, #fef1f5 0%, #ffffff 100%)', border: '1px solid rgba(235, 92, 142, 0.25)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontFamily: "'Playfair Display', Georgia, serif", fontSize: '20px', color: 'var(--ink)' }}>
                      Personnalisation des Images de la Page d&apos;Accueil
                    </h3>
                    <p style={{ margin: '6px 0 0', fontSize: '13px', color: 'var(--muted)' }}>
                      Changez en direct les visuels du grand carrousel (Hero), des cartes de collections (Abayas & Crocs) et de la bannière du bas.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={handleResetHomeVisuals}
                      className="btn btn-outline btn-sm"
                      title="Rétablir les visuels par défaut"
                    >
                      ↺ Rétablir défaut
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveHomeVisuals}
                      className="btn btn-primary"
                      disabled={isSavingHome}
                    >
                      {isSavingHome ? 'Enregistrement...' : '💾 Enregistrer les visuels'}
                    </button>
                  </div>
                </div>
              </div>

              {/* ================= SECTION 1: CARROUSEL PRINCIPAL (HERO) ================= */}
              <div className="panel-card">
                <div className="panel-header" style={{ borderBottom: '1px solid var(--stroke-light)', paddingBottom: '16px', marginBottom: '20px' }}>
                  <div>
                    <h3 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>🎠</span> 1. Carrousel Principal (Bannières Hero en haut)
                    </h3>
                    <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--muted)' }}>
                      Sélectionnez la diapositive à modifier (Diapo 1, 2 ou 3) et remplacez son image ou ses textes.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {homeForm.slides.map((s, idx) => (
                      <button
                        key={s.id || idx}
                        type="button"
                        onClick={() => setActiveSlideIndex(idx)}
                        className={`btn btn-sm ${activeSlideIndex === idx ? 'btn-primary' : 'btn-outline'}`}
                        style={{ fontSize: '12px', padding: '6px 14px' }}
                      >
                        Diapositive {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                {homeForm.slides[activeSlideIndex] && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                    {/* Live Preview of Current Slide */}
                    <div style={{
                      position: 'relative',
                      borderRadius: '16px',
                      overflow: 'hidden',
                      minHeight: '230px',
                      background: '#f7f1f3',
                      border: '1.5px solid var(--stroke)',
                      display: 'flex',
                      alignItems: 'center'
                    }}>
                      <img
                        src={homeForm.slides[activeSlideIndex].image || '/images/hero-abaya-pink.jpg'}
                        alt="Aperçu diapositive"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: homeForm.slides[activeSlideIndex].objectPosition || 'center 15%'
                        }}
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/images/hero-abaya-pink.jpg';
                        }}
                      />
                      <div style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(90deg, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0.72) 48%, rgba(255,255,255,0.12) 100%)'
                      }} />
                      <div style={{ position: 'relative', zIndex: 2, padding: '28px 34px', maxWidth: '460px' }}>
                        <span style={{ fontSize: '10.5px', fontWeight: 700, letterSpacing: '2px', color: 'var(--pink)', textTransform: 'uppercase' }}>
                          {homeForm.slides[activeSlideIndex].eyebrow || 'NOUVELLE COLLECTION'}
                        </span>
                        <h2 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: '24px', margin: '6px 0 8px', color: 'var(--ink)' }}>
                          {homeForm.slides[activeSlideIndex].top || 'Élégance'}{' '}
                          <span style={{ color: 'var(--pink)' }}>{homeForm.slides[activeSlideIndex].accent || 'au quotidien'}</span>
                        </h2>
                        <p style={{ fontSize: '12.5px', color: 'var(--ink-secondary)', margin: '0 0 14px', lineHeight: 1.4 }}>
                          {homeForm.slides[activeSlideIndex].desc || 'Description de la collection'}
                        </p>
                        <div style={{
                          display: 'inline-block',
                          background: 'var(--pink)',
                          color: '#fff',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          padding: '7px 18px',
                          borderRadius: '50px'
                        }}>
                          {homeForm.slides[activeSlideIndex].buttonText || 'Découvrir la collection'} →
                        </div>
                      </div>
                      <div style={{ position: 'absolute', bottom: '12px', right: '16px', zIndex: 2, background: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: '11px', padding: '3px 8px', borderRadius: '6px' }}>
                        Aperçu en direct · Diapositive {activeSlideIndex + 1}
                      </div>
                    </div>

                    {/* Image Selector */}
                    <div style={{ background: 'var(--bg)', padding: '18px', borderRadius: '14px', border: '1px solid var(--stroke)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <label className="form-label" style={{ margin: 0, fontWeight: 700 }}>
                          Image de la diapositive {activeSlideIndex + 1} *
                        </label>
                        <span style={{ fontSize: '11.5px', color: 'var(--muted)' }}>Format paysage recommandé (1200x600 px)</span>
                      </div>

                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer', margin: 0, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          📁 Téléverser une photo
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                uploadVisualImage(f, (url) => {
                                  const newSlides = [...homeForm.slides];
                                  newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], image: url };
                                  setHomeForm({ ...homeForm, slides: newSlides });
                                });
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '280px' }}>
                          <span style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>ou URL :</span>
                          <input
                            type="text"
                            className="form-input"
                            style={{ fontSize: '12px', padding: '7px 12px' }}
                            placeholder="URL de l'image (/images/... ou https://...)"
                            value={homeForm.slides[activeSlideIndex].image}
                            onChange={(e) => {
                              const newSlides = [...homeForm.slides];
                              newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], image: e.target.value };
                              setHomeForm({ ...homeForm, slides: newSlides });
                            }}
                          />
                        </div>
                      </div>

                      {/* Quick presets */}
                      <div style={{ marginTop: '14px' }}>
                        <span style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>
                          Ou choisir une image de la boutique :
                        </span>
                        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
                          {PRESET_IMAGES.map((preset, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              onClick={() => {
                                const newSlides = [...homeForm.slides];
                                newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], image: preset.url };
                                setHomeForm({ ...homeForm, slides: newSlides });
                                showToast(`Image "${preset.label}" appliquée à la diapo ${activeSlideIndex + 1}`);
                              }}
                              style={{
                                border: homeForm.slides[activeSlideIndex].image === preset.url ? '2px solid var(--pink)' : '1px solid var(--stroke)',
                                background: '#fff',
                                borderRadius: '8px',
                                padding: '4px 10px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                cursor: 'pointer',
                                fontSize: '11.5px',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                              }}
                            >
                              <img src={preset.url} alt="" style={{ width: '22px', height: '22px', borderRadius: '4px', objectFit: 'cover' }} />
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Image Framing / Focus position */}
                      <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px dashed var(--stroke)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <label className="form-label" style={{ margin: 0, fontSize: '12px', fontWeight: 700 }}>
                              🎯 Cadrage &amp; Alignement vertical de la photo :
                            </label>
                            <span style={{ fontSize: '11px', color: 'var(--muted)', display: 'block' }}>
                              Ajuste la photo pour que le visage, le hijab et les détails du modèle soient bien visibles sans être coupés.
                            </span>
                          </div>
                          <select
                            className="form-input"
                            style={{ maxWidth: '300px', fontSize: '12px', padding: '6px 10px' }}
                            value={homeForm.slides[activeSlideIndex].objectPosition || 'center 15%'}
                            onChange={(e) => {
                              const newSlides = [...homeForm.slides];
                              newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], objectPosition: e.target.value };
                              setHomeForm({ ...homeForm, slides: newSlides });
                            }}
                          >
                            <option value="center 15%">Haut / Visage &amp; Hijab (Recommandé pour Abayas)</option>
                            <option value="center">Centré (Standard)</option>
                            <option value="center 85%">Bas</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Text Form Fields for this slide */}
                    <div className="form-grid">
                      <div className="form-field">
                        <label className="form-label">Surtitre (badge haut)</label>
                        <input
                          type="text"
                          className="form-input"
                          value={homeForm.slides[activeSlideIndex].eyebrow}
                          onChange={(e) => {
                            const newSlides = [...homeForm.slides];
                            newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], eyebrow: e.target.value };
                            setHomeForm({ ...homeForm, slides: newSlides });
                          }}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label">Titre principal</label>
                        <input
                          type="text"
                          className="form-input"
                          value={homeForm.slides[activeSlideIndex].top}
                          onChange={(e) => {
                            const newSlides = [...homeForm.slides];
                            newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], top: e.target.value };
                            setHomeForm({ ...homeForm, slides: newSlides });
                          }}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label">Texte en rose (accent)</label>
                        <input
                          type="text"
                          className="form-input"
                          value={homeForm.slides[activeSlideIndex].accent}
                          onChange={(e) => {
                            const newSlides = [...homeForm.slides];
                            newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], accent: e.target.value };
                            setHomeForm({ ...homeForm, slides: newSlides });
                          }}
                        />
                      </div>
                      <div className="form-field">
                        <label className="form-label">Texte du bouton</label>
                        <input
                          type="text"
                          className="form-input"
                          value={homeForm.slides[activeSlideIndex].buttonText || 'Découvrir la collection'}
                          onChange={(e) => {
                            const newSlides = [...homeForm.slides];
                            newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], buttonText: e.target.value };
                            setHomeForm({ ...homeForm, slides: newSlides });
                          }}
                        />
                      </div>
                      <div className="form-field full">
                        <label className="form-label">Description sous le titre</label>
                        <input
                          type="text"
                          className="form-input"
                          value={homeForm.slides[activeSlideIndex].desc}
                          onChange={(e) => {
                            const newSlides = [...homeForm.slides];
                            newSlides[activeSlideIndex] = { ...newSlides[activeSlideIndex], desc: e.target.value };
                            setHomeForm({ ...homeForm, slides: newSlides });
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* ================= SECTION 2: CARTES CATÉGORIES (ABAYAS & CROCS) ================= */}
              <div className="panel-card">
                <div className="panel-header" style={{ borderBottom: '1px solid var(--stroke-light)', paddingBottom: '16px', marginBottom: '20px' }}>
                  <div>
                    <h3 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>👗👡</span> 2. Cartes de Collections (Abayas & Crocs)
                    </h3>
                    <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--muted)' }}>
                      Les deux grandes cartes horizontales sous le carrousel. Cliquez pour changer leur photographie ou titre.
                    </p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '22px' }}>
                  {homeForm.categoryCards.map((card, cIdx) => (
                    <div key={card.id || cIdx} style={{
                      background: 'var(--bg)',
                      borderRadius: '16px',
                      border: '1.5px solid var(--stroke)',
                      padding: '20px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '16px'
                    }}>
                      {/* Visual preview */}
                      <div style={{ position: 'relative', height: '180px', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--stroke)' }}>
                        <img
                          src={card.image || (card.id === 'abayas' ? '/images/category-abayas.jpg' : '/images/category-crocs.jpg')}
                          alt={card.title}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            objectPosition: card.objectPosition || (card.id === 'abayas' ? 'center 15%' : 'center')
                          }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = card.id === 'abayas' ? '/images/category-abayas.jpg' : '/images/category-crocs.jpg';
                          }}
                        />
                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.7) 100%)'
                        }} />
                        <div style={{ position: 'absolute', bottom: '14px', left: '16px', color: '#fff' }}>
                          <strong style={{ fontSize: '17px', display: 'block', fontFamily: "'Playfair Display', serif" }}>{card.title}</strong>
                          <span style={{ fontSize: '12px', opacity: 0.9 }}>{card.subtitle}</span>
                        </div>
                      </div>

                      {/* Photo change buttons */}
                      <div>
                        <label className="form-label" style={{ fontSize: '11.5px', marginBottom: '6px' }}>Photo de la carte {card.title} :</label>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer', margin: 0, fontSize: '11.5px', padding: '6px 12px' }}>
                            📷 Téléverser
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  uploadVisualImage(f, (url) => {
                                    const newCards = [...homeForm.categoryCards];
                                    newCards[cIdx] = { ...newCards[cIdx], image: url };
                                    setHomeForm({ ...homeForm, categoryCards: newCards });
                                  });
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>

                          <input
                            type="text"
                            className="form-input"
                            style={{ fontSize: '11.5px', padding: '6px 10px', flex: 1 }}
                            placeholder="URL de l'image..."
                            value={card.image}
                            onChange={(e) => {
                              const newCards = [...homeForm.categoryCards];
                              newCards[cIdx] = { ...newCards[cIdx], image: e.target.value };
                              setHomeForm({ ...homeForm, categoryCards: newCards });
                            }}
                          />
                        </div>
                      </div>

                      {/* Presets */}
                      <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
                        {PRESET_IMAGES.map((preset, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => {
                              const newCards = [...homeForm.categoryCards];
                              newCards[cIdx] = { ...newCards[cIdx], image: preset.url };
                              setHomeForm({ ...homeForm, categoryCards: newCards });
                              showToast(`Image "${preset.label}" sélectionnée`);
                            }}
                            style={{
                              border: card.image === preset.url ? '2px solid var(--pink)' : '1px solid var(--stroke)',
                              background: '#fff',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '11px',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      {/* Framing / Focus alignment */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', paddingTop: '4px' }}>
                        <label className="form-label" style={{ fontSize: '11.5px', margin: 0, whiteSpace: 'nowrap' }}>🎯 Cadrage photo :</label>
                        <select
                          className="form-input"
                          style={{ fontSize: '11.5px', padding: '5px 8px', flex: 1 }}
                          value={card.objectPosition || (card.id === 'abayas' ? 'center 15%' : 'center')}
                          onChange={(e) => {
                            const newCards = [...homeForm.categoryCards];
                            newCards[cIdx] = { ...newCards[cIdx], objectPosition: e.target.value };
                            setHomeForm({ ...homeForm, categoryCards: newCards });
                          }}
                        >
                          <option value="center 15%">Haut (Recommandé pour Abayas)</option>
                          <option value="center">Centré (Recommandé pour Crocs)</option>
                          <option value="center 85%">Bas</option>
                        </select>
                      </div>

                      {/* Text fields */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div className="form-field" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '11.5px' }}>Titre</label>
                          <input
                            type="text"
                            className="form-input"
                            style={{ fontSize: '12px', padding: '6px 10px' }}
                            value={card.title}
                            onChange={(e) => {
                              const newCards = [...homeForm.categoryCards];
                              newCards[cIdx] = { ...newCards[cIdx], title: e.target.value };
                              setHomeForm({ ...homeForm, categoryCards: newCards });
                            }}
                          />
                        </div>
                        <div className="form-field" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '11.5px' }}>Sous-titre</label>
                          <input
                            type="text"
                            className="form-input"
                            style={{ fontSize: '12px', padding: '6px 10px' }}
                            value={card.subtitle}
                            onChange={(e) => {
                              const newCards = [...homeForm.categoryCards];
                              newCards[cIdx] = { ...newCards[cIdx], subtitle: e.target.value };
                              setHomeForm({ ...homeForm, categoryCards: newCards });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ================= SECTION 3: GRANDE BANNIÈRE PROMO (BAS DE PAGE) ================= */}
              <div className="panel-card">
                <div className="panel-header" style={{ borderBottom: '1px solid var(--stroke-light)', paddingBottom: '16px', marginBottom: '20px' }}>
                  <div>
                    <h3 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>🎀</span> 3. Grande Bannière Promo / Vedette (Bas de page)
                    </h3>
                    <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--muted)' }}>
                      La bannière d&apos;accroche pleine largeur affichée juste avant le pied de page.
                    </p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'center' }}>
                  {/* Preview */}
                  <div style={{ position: 'relative', height: '210px', borderRadius: '16px', overflow: 'hidden', border: '1.5px solid var(--stroke)' }}>
                    <img
                      src={homeForm.promoBanner.image || '/images/promo-crocs.jpg'}
                      alt="Aperçu promo"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: homeForm.promoBanner.objectPosition || 'center'
                      }}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/images/promo-crocs.jpg';
                      }}
                    />
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.65) 100%)' }} />
                    <div style={{ position: 'absolute', bottom: '16px', left: '18px', right: '18px', color: '#fff' }}>
                      <h4 style={{ margin: '0 0 4px', fontFamily: "'Playfair Display', serif", fontSize: '18px' }}>{homeForm.promoBanner.title}</h4>
                      <p style={{ margin: 0, fontSize: '12px', opacity: 0.9 }}>{homeForm.promoBanner.desc}</p>
                    </div>
                  </div>

                  {/* Edit fields */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                      <label className="form-label" style={{ marginBottom: '6px' }}>Image de la bannière promo *</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                          📷 Téléverser
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                uploadVisualImage(f, (url) => {
                                  setHomeForm({
                                    ...homeForm,
                                    promoBanner: { ...homeForm.promoBanner, image: url }
                                  });
                                });
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          className="form-input"
                          style={{ fontSize: '12px', padding: '6px 10px', flex: 1 }}
                          value={homeForm.promoBanner.image}
                          onChange={(e) => setHomeForm({
                            ...homeForm,
                            promoBanner: { ...homeForm.promoBanner, image: e.target.value }
                          })}
                        />
                      </div>
                    </div>

                    {/* Framing / Alignment */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <label className="form-label" style={{ fontSize: '11.5px', margin: 0 }}>🎯 Cadrage photo :</label>
                      <select
                        className="form-input"
                        style={{ fontSize: '11.5px', padding: '5px 8px', flex: 1 }}
                        value={homeForm.promoBanner.objectPosition || 'center'}
                        onChange={(e) => setHomeForm({
                          ...homeForm,
                          promoBanner: { ...homeForm.promoBanner, objectPosition: e.target.value }
                        })}
                      >
                        <option value="center 15%">Haut</option>
                        <option value="center">Centré (Standard)</option>
                        <option value="center 85%">Bas</option>
                      </select>
                    </div>

                    <div className="form-field" style={{ margin: 0 }}>
                      <label className="form-label">Titre de la bannière</label>
                      <input
                        type="text"
                        className="form-input"
                        value={homeForm.promoBanner.title}
                        onChange={(e) => setHomeForm({
                          ...homeForm,
                          promoBanner: { ...homeForm.promoBanner, title: e.target.value }
                        })}
                      />
                    </div>

                    <div className="form-field" style={{ margin: 0 }}>
                      <label className="form-label">Description</label>
                      <input
                        type="text"
                        className="form-input"
                        value={homeForm.promoBanner.desc}
                        onChange={(e) => setHomeForm({
                          ...homeForm,
                          promoBanner: { ...homeForm.promoBanner, desc: e.target.value }
                        })}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div className="form-field" style={{ margin: 0 }}>
                        <label className="form-label">Texte du bouton</label>
                        <input
                          type="text"
                          className="form-input"
                          value={homeForm.promoBanner.buttonText}
                          onChange={(e) => setHomeForm({
                            ...homeForm,
                            promoBanner: { ...homeForm.promoBanner, buttonText: e.target.value }
                          })}
                        />
                      </div>
                      <div className="form-field" style={{ margin: 0 }}>
                        <label className="form-label">Lien du bouton</label>
                        <input
                          type="text"
                          className="form-input"
                          value={homeForm.promoBanner.buttonLink}
                          onChange={(e) => setHomeForm({
                            ...homeForm,
                            promoBanner: { ...homeForm.promoBanner, buttonLink: e.target.value }
                          })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Save & Preview Bar */}
              <div style={{
                position: 'sticky',
                bottom: '16px',
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(10px)',
                border: '1.5px solid var(--stroke)',
                borderRadius: '16px',
                padding: '14px 20px',
                boxShadow: 'var(--shadow-md)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                zIndex: 20
              }}>
                <div style={{ fontSize: '13px', color: 'var(--ink)' }}>
                  ✨ <strong>Persistance Cloud :</strong> Toutes les images enregistrées sont sauvegardées sur Supabase Cloud et conservées à chaque redéploiement.
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <Link href="/" target="_blank" className="btn btn-outline btn-sm">
                    👁️ Voir l&apos;accueil
                  </Link>
                  <button
                    type="button"
                    onClick={handleSaveHomeVisuals}
                    className="btn btn-primary"
                    disabled={isSavingHome}
                  >
                    {isSavingHome ? 'Enregistrement...' : '💾 Enregistrer tous les visuels'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SETTINGS */}
          {activeTab === 'settings' && (
            <div style={{ maxWidth: '800px' }}>
              <div className="panel-card" style={{ marginBottom: '24px' }}>
                <div className="panel-header">
                  <h3 className="panel-title">Coordonnées & Contact Boutique</h3>
                </div>

                <form onSubmit={handleSaveSettings}>
                  <div className="form-grid">
                    <div className="form-field">
                      <label className="form-label">Numéro WhatsApp Clientèle</label>
                      <input
                        type="text"
                        className="form-input"
                        value={settings.storePhone}
                        onChange={e => setSettings({ ...settings, storePhone: e.target.value })}
                        placeholder="78 599 91 86"
                      />
                    </div>

                    <div className="form-field">
                      <label className="form-label">Email Professionnel</label>
                      <input
                        type="email"
                        className="form-input"
                        value={settings.storeEmail}
                        onChange={e => setSettings({ ...settings, storeEmail: e.target.value })}
                        placeholder="contact@oumalya.sn"
                      />
                    </div>

                    <div className="form-field full">
                      <label className="form-label">Bandeau d&apos;annonce supérieur</label>
                      <input
                        type="text"
                        className="form-input"
                        value={settings.announcement}
                        onChange={e => setSettings({ ...settings, announcement: e.target.value })}
                      />
                    </div>
                  </div>

                  <div style={{ marginTop: '24px', display: 'flex', gap: '12px' }}>
                    <button type="submit" className="btn btn-primary">
                      Enregistrer les paramètres
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("⚠️ ATTENTION : Êtes-vous certain de vouloir réinitialiser le catalogue ? Vos produits personnalisés seront remplacés par les modèles de base.")) {
                          resetProducts();
                          showToast('Catalogue réinitialisé aux valeurs par défaut');
                        }
                      }}
                      className="btn btn-outline"
                      style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                    >
                      Restaurer catalogue de base
                    </button>

                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ==================== PRODUCT ADD / EDIT MODAL WITH LIVE SMARTPHONE MOCKUP ==================== */}
      {isProductModalOpen && (
        <div className="modal-overlay" onClick={() => setIsProductModalOpen(false)}>
          <div className="modal-window" onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h2>
                {productModalMode === 'create' ? 'Ajouter une nouvelle création' : 'Modifier la fiche produit'}
              </h2>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="btn btn-outline btn-icon"
                title="Fermer"
              >
                ✕
              </button>
            </div>

            <div className="modal-content-grid">
              {/* Form Pane */}
              <div className="modal-form-pane">
                <form onSubmit={handleSaveProduct}>
                  <div className="form-grid">
                    <div className="form-field full">
                      <label className="form-label">Nom du modèle *</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ex: Abaya Soie de Médine Rose Poudré"
                        value={productForm.name}
                        onChange={e => setProductForm({ ...productForm, name: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-field">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <label className="form-label" style={{ margin: 0 }}>Catégorie *</label>
                        <button
                          type="button"
                          onClick={() => setActiveTab('categories')}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--pink)',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: '2px 4px'
                          }}
                        >
                          + Nouvelle catégorie
                        </button>
                      </div>
                      <select
                        className="form-select"
                        value={productForm.category}
                        onChange={e => {
                          const catId = e.target.value;
                          const targetCat = categories.find(c => c.id === catId);
                          setProductForm({
                            ...productForm,
                            category: catId,
                            sizesText: targetCat?.defaultSizes?.join(', ') || 'Standard'
                          });
                        }}
                      >
                        {categories.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.icon ? `${c.icon} ` : ''}{c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label className="form-label">Prix unitaire (F CFA) *</label>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        className="form-input"
                        placeholder="Ex: 25000"
                        value={productForm.price}
                        onKeyDown={e => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                            e.preventDefault();
                          }
                        }}
                        onChange={e => {
                          const val = e.target.value.trim();
                          if (val === '') {
                            setProductForm(prev => ({ ...prev, price: '' }));
                            return;
                          }
                          const num = Number(val);
                          if (!isNaN(num) && num >= 0) {
                            setProductForm(prev => ({ ...prev, price: num }));
                          }
                        }}
                        required
                      />
                      <small style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px', display: 'block' }}>
                        Montant en F CFA (valeur positive uniquement)
                      </small>
                    </div>

                    <div className="form-field">
                      <label className="form-label">Couleur principale</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ex: Rose Poudré, Noir Ébène"
                        value={productForm.color}
                        onChange={e => setProductForm({ ...productForm, color: e.target.value })}
                      />
                    </div>

                    <div className="form-field">
                      <label className="form-label">Badge promotionnel</label>
                      <select
                        className="form-select"
                        value={productForm.badge}
                        onChange={e => setProductForm({ ...productForm, badge: e.target.value })}
                      >
                        <option value="Nouveauté">Nouveauté</option>
                        <option value="Populaire">Populaire</option>
                        <option value="Édition Limitée">Édition Limitée</option>
                        <option value="Coup de Cœur">Coup de Cœur</option>
                        <option value="Rupture Proche">Rupture Proche</option>
                      </select>
                    </div>

                    <div className="form-field full">
                      <label className="form-label">Tailles disponibles (séparées par une virgule)</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ex: S, M, L, XL ou 37, 38, 39"
                        value={productForm.sizesText}
                        onChange={e => setProductForm({ ...productForm, sizesText: e.target.value })}
                      />
                    </div>

                    {/* Image Selection Area - Multi-Photo Gallery */}
                    <div className="form-field full">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <label className="form-label" style={{ margin: 0 }}>
                          📸 Galerie Photos du modèle ({productForm.images?.length || 1} photo(s))
                        </label>
                        {isUploading && (
                          <span style={{ color: 'var(--pink)', fontSize: '11.5px', fontWeight: 600 }}>
                            ⏳ Téléversement des photos en cours...
                          </span>
                        )}
                      </div>

                      {/* Attached Photos Grid */}
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
                        gap: '12px',
                        marginBottom: '14px',
                        padding: '12px',
                        background: '#fcf8fa',
                        borderRadius: '14px',
                        border: '1px solid var(--stroke-light)'
                      }}>
                        {(productForm.images || [productForm.img]).map((imgUrl, imgIdx) => {
                          const isMain = imgIdx === 0;
                          return (
                            <div
                              key={imgIdx}
                              style={{
                                position: 'relative',
                                borderRadius: '10px',
                                overflow: 'hidden',
                                border: isMain ? '2px solid var(--pink)' : '1px solid var(--stroke)',
                                background: '#fff',
                                boxShadow: isMain ? '0 2px 8px rgba(235,92,142,0.2)' : 'none',
                                display: 'flex',
                                flexDirection: 'column'
                              }}
                            >
                              <div style={{ height: '90px', position: 'relative', background: '#ede5e8' }}>
                                <img
                                  src={imgUrl}
                                  alt={`Photo ${imgIdx + 1}`}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                  onError={e => { (e.target as HTMLImageElement).src = '/images/hero-abaya-pink.jpg'; }}
                                />

                                {isMain ? (
                                  <span
                                    style={{
                                      position: 'absolute',
                                      top: '4px',
                                      left: '4px',
                                      background: 'var(--pink)',
                                      color: '#fff',
                                      fontSize: '9.5px',
                                      fontWeight: 700,
                                      padding: '2px 6px',
                                      borderRadius: '100px',
                                      boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                                    }}
                                  >
                                    ⭐ Principale
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setProductForm(prev => {
                                        const currentImgs = [...(prev.images || [prev.img])];
                                        const [selected] = currentImgs.splice(imgIdx, 1);
                                        const nextImgs = [selected, ...currentImgs];
                                        return { ...prev, img: nextImgs[0], images: nextImgs };
                                      });
                                      showToast('Définie comme photo principale');
                                    }}
                                    style={{
                                      position: 'absolute',
                                      top: '4px',
                                      left: '4px',
                                      background: 'rgba(255,255,255,0.92)',
                                      border: 'none',
                                      fontSize: '9px',
                                      fontWeight: 600,
                                      color: '#120e10',
                                      padding: '2px 6px',
                                      borderRadius: '100px',
                                      cursor: 'pointer'
                                    }}
                                    title="Mettre en photo principale (1ère position)"
                                  >
                                    ⭐ Définir
                                  </button>
                                )}

                                {/* Delete photo button */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProductForm(prev => {
                                      const currentImgs = [...(prev.images || [prev.img])];
                                      if (currentImgs.length <= 1) {
                                        showToast('Le produit doit avoir au moins une photo');
                                        return prev;
                                      }
                                      currentImgs.splice(imgIdx, 1);
                                      return {
                                        ...prev,
                                        img: currentImgs[0],
                                        images: currentImgs
                                      };
                                    });
                                  }}
                                  style={{
                                    position: 'absolute',
                                    top: '4px',
                                    right: '4px',
                                    width: '20px',
                                    height: '20px',
                                    borderRadius: '50%',
                                    background: 'rgba(18, 14, 16, 0.75)',
                                    color: '#fff',
                                    border: 'none',
                                    fontSize: '11px',
                                    lineHeight: 1,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title="Supprimer cette photo"
                                >
                                  ✕
                                </button>
                              </div>

                              <div style={{ padding: '4px', fontSize: '10px', textAlign: 'center', color: 'var(--muted)' }}>
                                Photo #{imgIdx + 1}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Dropzone & Direct File Pick Card */}
                      <div
                        onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDropImage}
                        onClick={() => fileInputRef.current?.click()}
                        style={{
                          border: isDragging ? '2px dashed var(--pink)' : '2px dashed #f2b9cf',
                          background: isDragging ? '#fef4f7' : '#fcf8fa',
                          borderRadius: '16px',
                          padding: '16px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '16px',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                          marginBottom: '14px'
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <span style={{ fontSize: '20px' }}>📁</span>
                            <strong style={{ fontSize: '13.5px', color: 'var(--ink)' }}>
                              Ajoutez une ou plusieurs photos (Multi-sélection)
                            </strong>
                          </div>
                          <p style={{ margin: '0 0 10px', fontSize: '12px', color: 'var(--muted)', lineHeight: 1.4 }}>
                            Glissez vos fichiers ou cliquez pour sélectionner plusieurs images à la fois depuis votre PC ou smartphone (JPG, PNG, WEBP).
                          </p>

                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isUploading}
                              onClick={e => {
                                e.stopPropagation();
                                fileInputRef.current?.click();
                              }}
                              style={{ fontSize: '12px', padding: '6px 14px' }}
                            >
                              {isUploading ? 'Téléversement en cours...' : '+ Sélectionner des photos'}
                            </button>
                          </div>

                          {/* Hidden multiple file input */}
                          <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={handleFileUpload}
                          />
                        </div>
                      </div>

                      {/* Add photo by direct URL */}
                      <div style={{ marginBottom: '14px' }}>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--muted)', marginBottom: '4px' }}>
                          Ou ajouter une photo par lien URL web :
                        </label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input
                            type="text"
                            className="form-input"
                            style={{ fontSize: '12px', padding: '8px 12px' }}
                            placeholder="https://... ou /images/..."
                            value={customPhotoUrl}
                            onChange={e => setCustomPhotoUrl(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              if (!customPhotoUrl.trim()) return;
                              setProductForm(prev => {
                                const currentImgs = [...(prev.images || [prev.img])];
                                const nextImgs = [...currentImgs, customPhotoUrl.trim()];
                                return {
                                  ...prev,
                                  img: nextImgs[0],
                                  images: nextImgs
                                };
                              });
                              setCustomPhotoUrl('');
                              showToast('Photo ajoutée à la galerie !');
                            }}
                          >
                            + Ajouter
                          </button>
                        </div>
                      </div>

                      {/* Preset Gallery - Click to add to product photos */}
                      <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--ink)', marginBottom: '8px' }}>
                          ✨ Ou piochez dans les photos de la collection :
                        </label>
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
                          gap: '8px',
                          maxHeight: '150px',
                          overflowY: 'auto',
                          padding: '8px',
                          background: '#fff',
                          border: '1px solid var(--stroke-light)',
                          borderRadius: '12px'
                        }}>
                          {PRESET_IMAGES.map((preset, idx) => {
                            const isIncluded = (productForm.images || []).includes(preset.url);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setProductForm(prev => {
                                    const currentImgs = [...(prev.images || [prev.img])];
                                    if (currentImgs.includes(preset.url)) {
                                      showToast('Cette photo est déjà dans la galerie');
                                      return prev;
                                    }
                                    const nextImgs = [...currentImgs, preset.url];
                                    return {
                                      ...prev,
                                      img: nextImgs[0],
                                      images: nextImgs
                                    };
                                  });
                                  showToast(`Photo "${preset.label}" ajoutée`);
                                }}
                                title={`Ajouter ${preset.label}`}
                                style={{
                                  border: isIncluded ? '2px solid var(--pink)' : '1px solid var(--stroke)',
                                  padding: '3px',
                                  borderRadius: '8px',
                                  background: isIncluded ? '#fef4f7' : '#fff',
                                  cursor: 'pointer',
                                  textAlign: 'center',
                                  position: 'relative',
                                  outline: 'none',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <img
                                  src={preset.url}
                                  alt={preset.label}
                                  style={{
                                    width: '100%',
                                    height: '52px',
                                    objectFit: 'cover',
                                    borderRadius: '6px',
                                    display: 'block'
                                  }}
                                />
                                <span style={{
                                  display: 'block',
                                  fontSize: '9px',
                                  fontWeight: isIncluded ? 700 : 500,
                                  color: isIncluded ? 'var(--pink)' : 'var(--muted)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  marginTop: '2px'
                                }}>
                                  {preset.label.split(' ')[0]}
                                </span>
                                {isIncluded && (
                                  <div style={{
                                    position: 'absolute',
                                    top: '2px',
                                    right: '2px',
                                    background: 'var(--pink)',
                                    color: '#fff',
                                    borderRadius: '50%',
                                    width: '15px',
                                    height: '15px',
                                    fontSize: '9px',
                                    fontWeight: 'bold',
                                    display: 'grid',
                                    placeItems: 'center'
                                  }}>
                                    ✓
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="form-field full">
                      <label className="form-label">Description courte</label>
                      <textarea
                        rows={2}
                        className="form-textarea"
                        placeholder="Brève description de la coupe..."
                        value={productForm.desc}
                        onChange={e => setProductForm({ ...productForm, desc: e.target.value })}
                      />
                    </div>

                    <div className="form-field full">
                      <label className="form-label">Détails matière & entretien</label>
                      <textarea
                        rows={2}
                        className="form-textarea"
                        placeholder="Conseils de lavage, provenance du tissu..."
                        value={productForm.detail}
                        onChange={e => setProductForm({ ...productForm, detail: e.target.value })}
                      />
                    </div>
                  </div>

                  <div style={{ marginTop: '20px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setIsProductModalOpen(false)}
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={isSaving}
                    >
                      {isSaving ? 'Enregistrement...' : productModalMode === 'create' ? 'Créer le produit' : 'Sauvegarder les modifications'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Simulator Pane: Live Mobile iPhone Mockup */}
              <div className="modal-preview-pane">
                <span className="preview-title">Aperçu Mobile en Temps Réel</span>

                <div className="phone-mockup">
                  <div className="phone-camera" />
                  <div className="phone-screen">
                    <div className="phone-product-card">
                      <div className="phone-photo-wrap" style={{ position: 'relative' }}>
                        {(() => {
                          const previewImgs = Array.isArray(productForm.images) && productForm.images.length > 0
                            ? productForm.images
                            : [productForm.img || '/images/hero-abaya-pink.jpg'];
                          const currentPreview = previewImgs[adminPreviewIdx] || previewImgs[0];
                          const hasMulti = previewImgs.length > 1;

                          return (
                            <>
                              <img
                                src={currentPreview}
                                alt="Preview"
                                onError={e => {
                                  (e.target as HTMLImageElement).src = '/images/hero-abaya-pink.jpg';
                                }}
                              />
                              <span className="phone-tag">{productForm.badge}</span>

                              {hasMulti && (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      setAdminPreviewIdx(prev => (prev > 0 ? prev - 1 : previewImgs.length - 1));
                                    }}
                                    style={{
                                      position: 'absolute',
                                      left: '6px',
                                      top: '50%',
                                      transform: 'translateY(-50%)',
                                      width: '26px',
                                      height: '26px',
                                      borderRadius: '50%',
                                      background: 'rgba(255,255,255,0.92)',
                                      border: 'none',
                                      fontSize: '16px',
                                      lineHeight: 1,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: '#120e10',
                                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                                      zIndex: 2
                                    }}
                                  >
                                    ‹
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      setAdminPreviewIdx(prev => (prev < previewImgs.length - 1 ? prev + 1 : 0));
                                    }}
                                    style={{
                                      position: 'absolute',
                                      right: '6px',
                                      top: '50%',
                                      transform: 'translateY(-50%)',
                                      width: '26px',
                                      height: '26px',
                                      borderRadius: '50%',
                                      background: 'rgba(255,255,255,0.92)',
                                      border: 'none',
                                      fontSize: '16px',
                                      lineHeight: 1,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: '#120e10',
                                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                                      zIndex: 2
                                    }}
                                  >
                                    ›
                                  </button>
                                  <div
                                    style={{
                                      position: 'absolute',
                                      bottom: '6px',
                                      left: '50%',
                                      transform: 'translateX(-50%)',
                                      background: 'rgba(18,14,16,0.65)',
                                      color: '#fff',
                                      padding: '2px 6px',
                                      borderRadius: '100px',
                                      fontSize: '9px',
                                      fontWeight: 700,
                                      zIndex: 2
                                    }}
                                  >
                                    {adminPreviewIdx + 1} / {previewImgs.length}
                                  </div>
                                </>
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div className="phone-details">
                        <span className="phone-cat">
                          {(categories.find(c => c.id === productForm.category)?.name) || 'Collection OUMALYA'}
                        </span>
                        <div className="phone-name">
                          {productForm.name || 'Nom du produit...'}
                        </div>
                        <div className="phone-price">
                          {formatPrice(Number(productForm.price) || 0)}
                        </div>
                        <button type="button" className="phone-btn">
                          Commander sur WhatsApp →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <p style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '16px', textAlign: 'center', maxWidth: '240px' }}>
                  Ce simulateur reproduit exactement la carte produit visible par vos clientes sur smartphone.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DELETE PRODUCT CONFIRMATION MODAL ==================== */}
      {deletingProduct && (
        <div className="modal-overlay" onClick={() => setDeletingProduct(null)}>
          <div className="modal-window" style={{ maxWidth: '440px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h2 style={{ color: '#d82b4f' }}>Supprimer le produit ?</h2>
              <button onClick={() => setDeletingProduct(null)} className="btn btn-outline btn-icon">
                ✕
              </button>
            </div>
            <div style={{ padding: '24px' }}>
              <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--ink)' }}>
                Êtes-vous sûre de vouloir supprimer définitivement le modèle <strong>{deletingProduct.name}</strong> ?
              </p>
              <p style={{ margin: '0 0 24px', fontSize: '12px', color: 'var(--muted)' }}>
                Cette action retirera le produit immédiatement de la boutique en ligne.
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button onClick={() => setDeletingProduct(null)} className="btn btn-outline">
                  Annuler
                </button>
                <button onClick={handleConfirmDelete} className="btn btn-danger">
                  Oui, supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CATEGORIES MANAGEMENT MODAL ==================== */}
      {/* CATEGORY MODAL (ADD & EDIT WITH REFERENCE IMAGE) */}
      {isCategoryModalOpen && (
        <div className="modal-overlay" onClick={() => setIsCategoryModalOpen(false)}>
          <div className="modal-window" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-top">
              <h2>
                {categoryModalMode === 'create'
                  ? '✨ Nouvelle Catégorie'
                  : `✏️ Modifier la catégorie : ${categoryForm.name}`}
              </h2>
              <button onClick={() => setIsCategoryModalOpen(false)} className="btn btn-outline btn-icon">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCategory}>
              <div style={{ padding: '24px' }}>
                {/* Reference Image Section */}
                <div style={{ marginBottom: '22px' }}>
                  <label className="form-label" style={{ marginBottom: '8px' }}>
                    Image de référence (Bannière & Vignette de la catégorie)
                  </label>

                  <div
                    style={{
                      display: 'flex',
                      gap: '16px',
                      alignItems: 'center',
                      background: '#fcf8fa',
                      border: '1.5px dashed rgba(235, 92, 142, 0.35)',
                      borderRadius: '14px',
                      padding: '14px'
                    }}
                  >
                    {/* Live Preview */}
                    <div
                      style={{
                        width: '130px',
                        height: '95px',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        background: '#ede5e8',
                        flexShrink: 0,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
                      }}
                    >
                      <img
                        src={categoryForm.image || '/images/hero-abaya-pink.jpg'}
                        alt="Aperçu catégorie"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>

                    {/* Image Controls */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <input
                        type="file"
                        accept="image/*"
                        ref={catModalFileInputRef}
                        style={{ display: 'none' }}
                        onChange={e => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setIsUploadingCatImg(true);
                            uploadVisualImage(file, url => {
                              setCategoryForm(prev => ({ ...prev, image: url }));
                              setIsUploadingCatImg(false);
                            });
                          }
                        }}
                      />

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                        <button
                          type="button"
                          onClick={() => catModalFileInputRef.current?.click()}
                          className="btn btn-primary btn-sm"
                          disabled={isUploadingCatImg}
                        >
                          {isUploadingCatImg ? 'Téléversement...' : '📁 Choisir une photo'}
                        </button>

                        <button
                          type="button"
                          onClick={() => setCategoryForm(prev => ({ ...prev, image: '/images/category-abayas.jpg' }))}
                          className="btn btn-outline btn-sm"
                        >
                          Abayas
                        </button>
                        <button
                          type="button"
                          onClick={() => setCategoryForm(prev => ({ ...prev, image: '/images/category-crocs.jpg' }))}
                          className="btn btn-outline btn-sm"
                        >
                          Crocs
                        </button>
                        <button
                          type="button"
                          onClick={() => setCategoryForm(prev => ({ ...prev, image: '/images/hero-abaya-pink.jpg' }))}
                          className="btn btn-outline btn-sm"
                        >
                          Rose Élégant
                        </button>
                      </div>

                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ou collez une URL d'image directe..."
                        value={categoryForm.image}
                        onChange={e => setCategoryForm(prev => ({ ...prev, image: e.target.value }))}
                        style={{ fontSize: '12px', padding: '6px 10px', height: '36px' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Form Fields Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                  <div className="form-field">
                    <label className="form-label">Nom de la catégorie *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ex: Robes de Soirée, Sacs, Sandales..."
                      value={categoryForm.name}
                      onChange={e => setCategoryForm(prev => ({ ...prev, name: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label">Libellé de collection</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ex: SACS · COLLECTION HAUTE COUTURE"
                      value={categoryForm.label}
                      onChange={e => setCategoryForm(prev => ({ ...prev, label: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Emoji / Icon */}
                <div className="form-field" style={{ marginBottom: '14px' }}>
                  <label className="form-label">Icône / Emoji de la catégorie</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {['👗', '👡', '👜', '🧕', '✨', '💍', '🎀', '👒', '🌸', '👠', '💎', '🏷️'].map(emoji => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setCategoryForm(prev => ({ ...prev, icon: emoji }))}
                        style={{
                          fontSize: '18px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          border: categoryForm.icon === emoji ? '2px solid var(--pink)' : '1px solid var(--stroke)',
                          background: categoryForm.icon === emoji ? '#fef4f7' : '#fff',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        {emoji}
                      </button>
                    ))}
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '60px', textAlign: 'center', padding: '6px' }}
                      value={categoryForm.icon}
                      onChange={e => setCategoryForm(prev => ({ ...prev, icon: e.target.value }))}
                      placeholder="Autre"
                      maxLength={4}
                    />
                  </div>
                </div>

                {/* Default Sizes */}
                <div className="form-field" style={{ marginBottom: '16px' }}>
                  <label className="form-label">Tailles par défaut pour les futurs modèles</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ex: S, M, L, XL ou 36, 37, 38, 39 ou Standard"
                    value={categoryForm.sizesText}
                    onChange={e => setCategoryForm(prev => ({ ...prev, sizesText: e.target.value }))}
                  />
                  <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', color: 'var(--muted)', alignSelf: 'center' }}>Suggestions rapides :</span>
                    <button
                      type="button"
                      onClick={() => setCategoryForm(prev => ({ ...prev, sizesText: 'S, M, L, XL' }))}
                      style={{ fontSize: '10.5px', background: '#f5eff2', border: 'none', borderRadius: '4px', padding: '3px 8px', cursor: 'pointer' }}
                    >
                      Vêtements (S, M, L, XL)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryForm(prev => ({ ...prev, sizesText: '36, 37, 38, 39, 40, 41' }))}
                      style={{ fontSize: '10.5px', background: '#f5eff2', border: 'none', borderRadius: '4px', padding: '3px 8px', cursor: 'pointer' }}
                    >
                      Pointures (36-41)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryForm(prev => ({ ...prev, sizesText: 'Standard' }))}
                      style={{ fontSize: '10.5px', background: '#f5eff2', border: 'none', borderRadius: '4px', padding: '3px 8px', cursor: 'pointer' }}
                    >
                      Standard (Taille Unique)
                    </button>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  justifyContent: 'flex-end',
                  padding: '16px 24px',
                  borderTop: '1px solid var(--stroke-light)',
                  background: '#fcf8fa',
                  borderRadius: '0 0 16px 16px'
                }}
              >
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setIsCategoryModalOpen(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSavingCategory || isUploadingCatImg}
                >
                  {isSavingCategory
                    ? 'Enregistrement...'
                    : categoryModalMode === 'create'
                    ? '+ Créer la catégorie'
                    : '💾 Enregistrer les modifications'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

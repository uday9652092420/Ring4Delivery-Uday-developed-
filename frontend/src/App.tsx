import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";

const API_BASE = `${(process.env.REACT_APP_API_URL || "http://localhost:5000").replace(/\/+$/, "")}/api`;
const AUTH_TOKEN_KEY = "ring4delivery.session";

const categories = [
  { name: "Fresh Food", note: "Meals & staples", icon: "🍲" },
  { name: "Milk & Dairy", note: "Morning fresh", icon: "🥛" },
  { name: "Fruits", note: "Seasonal picks", icon: "🍓" },
  { name: "Vegetables", note: "Farm fresh daily", icon: "🥦" },
  { name: "Meat & Chicken", note: "Clean & fresh", icon: "🍗" },
  { name: "Medicines", note: "Essential care", icon: "💊" }
];

const isMedicineService = (serviceName: string) => /medicine/i.test(serviceName);
const isPickupDropService = (serviceName: string) => /pick\s*up\s*(?:&|and)\s*drop/i.test(serviceName);

const deliveryServices = [
  { name: "Fresh Food", icon: "🍲", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=85" },
  { name: "Vegetables", icon: "🥦", image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=700&q=85" },
  { name: "Medicines", icon: "💊", image: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=700&q=85" },
  { name: "Fruits", icon: "🍎", image: "https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=700&q=85" },
  { name: "Meat & Chicken", icon: "🍗", image: "https://images.unsplash.com/photo-1587593810167-a84920ea0781?auto=format&fit=crop&w=700&q=85" },
  { name: "Birthday Cakes", icon: "🎂", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=85" }
];

const aboutProducts = [
  { name: "Food", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=240&q=85" },
  { name: "Medicines", image: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=240&q=85" },
  { name: "Milk", image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=240&q=85" },
  { name: "Fruits", image: "https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=240&q=85" },
  { name: "Vegetables", image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=240&q=85" },
  { name: "Birthday Cakes", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=240&q=85" }
];

const ITEM_CATEGORIES = ["Food", "Meat", "Milk", "Fruits", "Veggies", "Grocery"] as const;
type ItemCategory = typeof ITEM_CATEGORIES[number];
type ItemRequestCategory = "vegetables" | "fruits" | "groceries";
type MenuItem = { id: number; name: string; price: string; quantityInfo: string; image?: string; inStock: boolean; category: ItemCategory };
type ApiMenuItem = { id: number; name: string; price: string | number; quantity_info?: string | null; image_url?: string | null; in_stock?: boolean | null; category?: string | null };
type Vendor = { id: number; name: string; address: string; image?: string; items: MenuItem[] };
type CartItem = { key: string; itemId: number; vendorId: number; serviceName: string; vendorName: string; name: string; price: string; quantityInfo: string; quantity: number; image?: string; shopDetails?: string; customRequest?: "medicine" | "item-request" | "pickup-drop"; pickupDetails?: string; dropDetails?: string; pickupLocation?: DeliveryLocation; dropLocation?: DeliveryLocation; prescriptionAttachment?: { name: string; type: string; dataUrl: string } };
const ITEM_REQUEST_LABELS: Record<ItemRequestCategory, { title: string; fieldLabel: string; placeholder: string }> = {
  vegetables: {
    title: "Vegies",
    fieldLabel: "Enter required vegies",
    placeholder: "Example:\n2 kg potatoes\n1 kg tomatoes"
  },
  fruits: {
    title: "Fruits",
    fieldLabel: "Enter required fruits",
    placeholder: "Example:\n6 apples\n1 dozen bananas"
  },
  groceries: {
    title: "Groceries",
    fieldLabel: "Enter required groceries",
    placeholder: "Example:\n2 kg rice\n1 litre cooking oil"
  }
};
const getItemRequestCategory = (serviceName: string): ItemRequestCategory | null => {
  if (/vegies|vegetables?/i.test(serviceName)) return "vegetables";
  if (/fruit/i.test(serviceName)) return "fruits";
  if (/grocer/i.test(serviceName)) return "groceries";
  return null;
};
type DeliveryLocation = { latitude: number; longitude: number };
type ManagedService = { id?: number; name: string; image: string; active?: boolean };
type DashboardStats = { services: number; shops: number; items: number };
type UserPermissions = { services: number[]; stores: number[]; items: number[] };
type AccountRole = "admin" | "stock_manager" | "delivery_boy";
type AuthUser = { id: number; username: string; role: AccountRole; permissions?: UserPermissions };
type ManagedUser = AuthUser & { active: boolean };
const accountRoleLabel = (role: AccountRole) => role === "admin" ? "Admin" : role === "stock_manager" ? "Stock Manager" : "Delivery Boy";
type SavedOrder = {
  id: number;
  customer_name: string;
  phone: string;
  address: string;
  status: string;
  total: number | string;
  items: CartItem[];
  location: DeliveryLocation | null;
  special_instructions: string;
  created_at: string;
};

const normalizeMenuItem = (item: ApiMenuItem): MenuItem => ({
  id: item.id,
  name: item.name,
  price: String(item.price),
  quantityInfo: item.quantity_info || "",
  image: item.image_url || "",
  inStock: item.in_stock ?? true,
  category: ITEM_CATEGORIES.find((category) => category === item.category) || "Food"
});

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

const formatCurrency = (value: number | string | null | undefined) => {
  const amount = Number(value);
  return INR_FORMATTER.format(Number.isFinite(amount) ? amount : 0);
};

const formatOrderDate = (value: string) => {
  const date = new Date(value);
  const dateParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).formatToParts(date);
  const datePart = (type: string) => dateParts.find((part) => part.type === type)?.value || "";
  const time = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).format(date);
  return `${datePart("day")}-${datePart("month")}-${datePart("year")} ${time}`;
};

const orderWhatsAppUrl = (order: SavedOrder) => {
  const hasCustomRequest = order.items.some((item) => item.customRequest);
  const lines = [
    `Ring4Delivery order #${order.id}`,
    `Date/time: ${formatOrderDate(order.created_at)}`,
    `Customer: ${order.customer_name}`,
    `Mobile: ${order.phone}`,
    `Address: ${order.address}`,
    ...(order.location
      ? [`Live location: https://www.google.com/maps?q=${order.location.latitude},${order.location.longitude}`]
      : []),
    "",
    "Order items:",
    ...order.items.map((item, index) => {
      if (item.customRequest === "pickup-drop") {
        return [
          `${index + 1}. Pickup & Drop request`,
          `Pickup: ${item.pickupDetails || ""}`,
          `Pickup location: ${item.pickupLocation ? `https://www.google.com/maps?q=${item.pickupLocation.latitude},${item.pickupLocation.longitude}` : "Not captured"}`,
          `Drop: ${item.dropDetails || ""}`,
          `Drop location: ${item.dropLocation ? `https://www.google.com/maps?q=${item.dropLocation.latitude},${item.dropLocation.longitude}` : "Not captured"}`
        ].join("\n");
      }
      if (item.customRequest === "medicine") {
        return `${index + 1}. Medicine request: ${item.quantityInfo}; ${item.shopDetails ? `Shop / brand: ${item.shopDetails}; ` : ""}quantity: ${item.quantity}${item.prescriptionAttachment ? `; Prescription / receipt attached: ${item.prescriptionAttachment.name}` : ""}`;
      }
      if (item.customRequest === "item-request") {
        return `${index + 1}. ${item.serviceName} request: ${item.quantityInfo}`;
      }
      return `${index + 1}. ${item.name}${item.quantityInfo ? ` (${item.quantityInfo})` : ""} — ${item.quantity} × ${formatCurrency(item.price)} (${item.vendorName}, ${item.serviceName})`;
    }),
    `Total${hasCustomRequest ? " (custom request prices to be confirmed)" : ""}: ${formatCurrency(order.total)}`,
    ...(order.special_instructions ? [`Special instructions: ${order.special_instructions}`] : [])
  ].join("\n");
  return `https://wa.me/916281407746?text=${encodeURIComponent(lines)}`;
};

function SocialLinks({ className }: { className: string }) {
  return (
    <div className={className} role="group" aria-label="Social media">
      <a href="https://wa.me/916281407746" target="_blank" rel="noopener noreferrer" aria-label="Contact Ring4Delivery on WhatsApp" title="WhatsApp">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L4 20l1.1-4A8.2 8.2 0 1 1 20.2 11.7Z" />
          <path d="M8.2 7.5c-.4.5-.7 1.2-.5 2 .4 1.6 1.7 3.4 3.2 4.7 1.5 1.3 3.4 2.1 4.8 2 .8-.1 1.4-.6 1.7-1.1l-2.5-1.5-1.1 1a8.8 8.8 0 0 1-3.9-3.5l.8-1.1-1.4-2.7Z" />
        </svg>
      </a>
      <a href="https://www.instagram.com/ring4delivery?dmpr=Y3l0ZXlscjdncGUw&utm_source=qr" target="_blank" rel="noopener noreferrer" aria-label="Visit Ring4Delivery on Instagram" title="Instagram">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle className="social-instagram-dot" cx="17.5" cy="6.8" r="1" />
        </svg>
      </a>
    </div>
  );
}

function ActionIconButton({ action, label, onClick }: { action: "edit" | "delete"; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`action-icon-button action-icon-button--${action}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {action === "edit" ? (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="m14 5 5 5M4 20l4.2-.8L19 8.4 15.6 5 4.8 15.8 4 20Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
        </svg>
      )}
    </button>
  );
}

function AboutScreen({ onStartOrder }: { onStartOrder: () => void }) {
  return (
    <section className="about-page section">
      <figure className="about-page-image">
        <img src="/assets/jangaon-delivery.jpg" alt="Jangaon railway station sign in Jangaon, Telangana" />
        <figcaption>Jangaon District · Telangana</figcaption>
      </figure>
      <div className="about-page-content">
        <p className="eyebrow">ABOUT RING4DELIVERY</p>
        <h1>Your local daily essentials, delivered across Jangaon.</h1>
        <p>Ring4Delivery is a local delivery service based in Jangaon District Town, designed especially for families in Jangaon and nearby villages.</p>
        <p>We bring clean, fresh, quality-checked food, medicines, vegetables, milk, fruits, groceries and birthday cakes straight to your doorstep. With hygienic handling, affordable prices and prompt local delivery, we make everyday shopping easier for our community.</p>
        <ul className="about-page-promises">
          <li>Fresh, quality-checked essentials</li>
          <li>Clean and hygienic handling</li>
          <li>Affordable, prompt doorstep delivery</li>
        </ul>
        <a className="primary-button" href="#/services" onClick={onStartOrder}>Start an order →</a>
      </div>
    </section>
  );
}

function App() {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [deliverySliderHovered, setDeliverySliderHovered] = useState(false);
  const [deliverySliderFocused, setDeliverySliderFocused] = useState(false);
  const deliverySliderRef = useRef<HTMLDivElement>(null);
  const deliverySliderPaused = deliverySliderHovered || deliverySliderFocused;
  const [menuItemQuantities, setMenuItemQuantities] = useState<Record<number, number>>({});
  const [cartNotice, setCartNotice] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [currentLocation, setCurrentLocation] = useState<DeliveryLocation | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [placedOrder, setPlacedOrder] = useState<SavedOrder | null>(null);
  const [orderSubmissionError, setOrderSubmissionError] = useState("");
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [whatsappPopupBlocked, setWhatsappPopupBlocked] = useState(false);
  const [ordersScreen, setOrdersScreen] = useState(window.location.hash === "#/orders");
  const [ordersList, setOrdersList] = useState<SavedOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [ordersRefresh, setOrdersRefresh] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [servicesScreen, setServicesScreen] = useState(window.location.hash === "#/services");
  const [jobsScreen, setJobsScreen] = useState(window.location.hash === "#/jobs");
  const [aboutScreen, setAboutScreen] = useState(window.location.hash === "#/about");
  const [contactScreen, setContactScreen] = useState(window.location.hash === "#/contact");
  const [adminDashboard, setAdminDashboard] = useState(false);
  const [managedServices, setManagedServices] = useState<ManagedService[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [serviceStatus, setServiceStatus] = useState<Record<string, boolean>>({});
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [dashboardStatsLoading, setDashboardStatsLoading] = useState(false);
  const [dashboardStatsRefresh, setDashboardStatsRefresh] = useState(0);
  const [dashboardShopService, setDashboardShopService] = useState("");
  const [dashboardShops, setDashboardShops] = useState<Vendor[]>([]);
  const [dashboardShopId, setDashboardShopId] = useState<number | null>(null);
  const [dashboardItems, setDashboardItems] = useState<MenuItem[]>([]);
  const [dashboardShopsLoading, setDashboardShopsLoading] = useState(false);
  const [dashboardItemsLoading, setDashboardItemsLoading] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<string | null>(null);
  const [serviceName, setServiceName] = useState("");
  const [serviceImage, setServiceImage] = useState("");
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vendorService, setVendorService] = useState("");
  const [vendorsByService, setVendorsByService] = useState<Record<string, Vendor[]>>({});
  const [vendorsLoadingByService, setVendorsLoadingByService] = useState<Record<string, boolean>>({});
  const [editingVendorId, setEditingVendorId] = useState<number | null>(null);
  const [vendorName, setVendorName] = useState("");
  const [vendorAddress, setVendorAddress] = useState("");
  const [vendorImage, setVendorImage] = useState("");
  const [activeVendorId, setActiveVendorId] = useState<number | null>(null);
  const [editingMenuItemId, setEditingMenuItemId] = useState<number | null>(null);
  const [menuItemName, setMenuItemName] = useState("");
  const [menuItemPrice, setMenuItemPrice] = useState("");
  const [menuItemQuantityInfo, setMenuItemQuantityInfo] = useState("");
  const [menuItemImage, setMenuItemImage] = useState("");
  const [menuItemCategory, setMenuItemCategory] = useState<ItemCategory>("Food");
  const [itemFormOpen, setItemFormOpen] = useState(false);
  const [updatingMenuItemIds, setUpdatingMenuItemIds] = useState<number[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [shopMasterService, setShopMasterService] = useState("");
  const [itemsMasterService, setItemsMasterService] = useState("");
  const [itemsMasterVendorId, setItemsMasterVendorId] = useState<number | null>(null);
  const [itemsMasterCategory, setItemsMasterCategory] = useState<ItemCategory | "All">("All");
  const [masterError, setMasterError] = useState("");
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [userStatusUpdatingIds, setUserStatusUpdatingIds] = useState<number[]>([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [userName, setUserName] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [userRole, setUserRole] = useState<AccountRole>("stock_manager");
  const [userActive, setUserActive] = useState(true);
  const [publicSelectedService, setPublicSelectedService] = useState("");
  const [publicSelectedVendor, setPublicSelectedVendor] = useState<number | null>(null);
  const [medicineDetails, setMedicineDetails] = useState("");
  const [medicineRequestError, setMedicineRequestError] = useState("");
  const [itemRequestDetails, setItemRequestDetails] = useState("");
  const [itemRequestError, setItemRequestError] = useState("");
  const [prescriptionAttachment, setPrescriptionAttachment] = useState<{ name: string; type: string; dataUrl: string } | null>(null);
  const [prescriptionAttachmentError, setPrescriptionAttachmentError] = useState("");
  const [pickupDetails, setPickupDetails] = useState("");
  const [dropDetails, setDropDetails] = useState("");
  const [pickupLocation, setPickupLocation] = useState<DeliveryLocation | null>(null);
  const [dropLocation, setDropLocation] = useState<DeliveryLocation | null>(null);
  const [pickupLocationLoading, setPickupLocationLoading] = useState(false);
  const [dropLocationLoading, setDropLocationLoading] = useState(false);
  const [pickupLocationError, setPickupLocationError] = useState("");
  const [dropLocationError, setDropLocationError] = useState("");
  const [pickupDropError, setPickupDropError] = useState("");
  const loggedIn = authUser !== null;
  const isAdmin = authUser?.role === "admin";
  const isStockManager = authUser?.role === "stock_manager";
  const isDeliveryBoy = authUser?.role === "delivery_boy";
  const cartCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cartItems.reduce((total, item) => total + (Number(item.price) || 0) * item.quantity, 0);
  const hasMedicineRequest = cartItems.some((item) => item.customRequest === "medicine");
  const itemRequestServices = Array.from(new Set(cartItems.filter((item) => item.customRequest === "item-request").map((item) => item.serviceName)));
  const selectedItemRequestCategory = getItemRequestCategory(publicSelectedService);
  const hasPickupDropRequest = cartItems.some((item) => item.customRequest === "pickup-drop");
  const requiresDeliveryAddress = cartItems.some((item) => item.customRequest !== "pickup-drop");
  const cartPriceLabel = (item: CartItem) => {
    if (item.customRequest === "medicine") return "Confirm with pharmacy";
    if (item.customRequest === "item-request") return `Confirm with ${item.serviceName.toLowerCase()} shop`;
    if (item.customRequest === "pickup-drop") return "Confirm with delivery team";
    return formatCurrency((Number(item.price) || 0) * item.quantity);
  };
  const selectedShopItems = (vendorsByService[itemsMasterService] || []).find((vendor) => vendor.id === itemsMasterVendorId)?.items || [];
  const itemsMasterServiceId = managedServices.find((service) => service.name === itemsMasterService)?.id;

  const hasPermissionScope = (resource: keyof UserPermissions, id: number) => {
    const scopes = authUser?.permissions?.[resource];
    return Boolean(scopes && (scopes.includes(0) || scopes.includes(id)));
  };
  const canManageService = (serviceId: number) => hasPermissionScope("services", serviceId);
  const canManageStore = (serviceId: number, storeId: number) =>
    canManageService(serviceId) || hasPermissionScope("stores", storeId);
  const canManageItem = (serviceId: number, storeId: number, itemId: number) =>
    canManageStore(serviceId, storeId) || hasPermissionScope("items", itemId);
  const canCreateService = () => hasPermissionScope("services", 0);
  const canCreateStore = (serviceId: number) => canManageService(serviceId) || hasPermissionScope("stores", 0);
  const canCreateItem = (serviceId: number, storeId: number) =>
    canManageStore(serviceId, storeId) || hasPermissionScope("items", 0);
  const filteredShopItems = selectedShopItems.filter((item) =>
    (itemsMasterCategory === "All" || item.category === itemsMasterCategory) &&
    itemsMasterServiceId !== undefined &&
    canManageItem(itemsMasterServiceId, itemsMasterVendorId ?? -1, item.id)
  );

  const authHeaders = (): Record<string, string> => {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const refreshDashboardStats = () => setDashboardStatsRefresh((revision) => revision + 1);

  const updateMenuItemQuantity = (itemId: number, quantity: number) => {
    setMenuItemQuantities((current) => ({
      ...current,
      [itemId]: Math.max(1, quantity)
    }));
  };

  const addMenuItemToCart = (item: MenuItem, vendor: Vendor, serviceName: string) => {
    if (!item.inStock) {
      setCartNotice(`${item.name} is currently out of stock.`);
      return;
    }
    const quantity = menuItemQuantities[item.id] || 1;
    const key = `${vendor.id}:${item.id}`;
    setCartItems((current) => {
      const existing = current.find((cartItem) => cartItem.key === key);
      if (existing) {
        return current.map((cartItem) => cartItem.key === key ? { ...cartItem, quantity: cartItem.quantity + quantity } : cartItem);
      }
      return [...current, {
        key,
        itemId: item.id,
        vendorId: vendor.id,
        serviceName,
        vendorName: vendor.name,
        name: item.name,
        price: item.price,
        quantityInfo: item.quantityInfo,
        quantity,
        image: item.image
      }];
    });
    setCartNotice(`${quantity} × ${item.name} added to cart.`);
    setPlacedOrder(null);
    setMenuItemQuantities((current) => ({ ...current, [item.id]: 1 }));
  };

  const updateCartQuantity = (key: string, quantity: number) => {
    setCartItems((current) => current.map((item) => item.key === key ? { ...item, quantity: Math.max(1, quantity) } : item));
    setPlacedOrder(null);
  };

  const removeCartItem = (key: string) => {
    setCartItems((current) => current.filter((item) => item.key !== key));
    setPlacedOrder(null);
  };

  const clearCart = () => {
    setCartItems([]);
    setCartNotice("");
    setPlacedOrder(null);
    setOrderSubmissionError("");
  };

  const requestCurrentLocation = (
    onLocation: (location: DeliveryLocation | null) => void,
    setLoading: (loading: boolean) => void,
    setError: (message: string) => void
  ) => {
    setError("");
    setLoading(true);
    if (!navigator.geolocation) {
      setError("Location is not supported by this browser.");
      setLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onLocation({ latitude: coords.latitude, longitude: coords.longitude });
        setLoading(false);
      },
      (error) => {
        setError(error.code === error.PERMISSION_DENIED
          ? "Location permission was denied. Enable location access and try again."
          : "Could not capture your location. Please try again.");
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const captureCurrentLocation = () => {
    setCurrentLocation(null);
    requestCurrentLocation(setCurrentLocation, setLocationLoading, setLocationError);
  };

  const capturePickupLocation = () => {
    setPickupLocation(null);
    setPickupDropError("");
    requestCurrentLocation(setPickupLocation, setPickupLocationLoading, setPickupLocationError);
  };

  const captureDropLocation = () => {
    setDropLocation(null);
    setPickupDropError("");
    requestCurrentLocation(setDropLocation, setDropLocationLoading, setDropLocationError);
  };

  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cartItems.length || orderSubmitting) return;
    if (requiresDeliveryAddress && !currentLocation) {
      setLocationError("Capture your current location before placing the order.");
      return;
    }
    const whatsappWindow = window.open("", "_blank");
    if (whatsappWindow) whatsappWindow.opener = null;
    setWhatsappPopupBlocked(!whatsappWindow);
    setOrderSubmitting(true);
    setOrderSubmissionError("");
    try {
      const response = await fetch(`${API_BASE}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: customerPhone.trim(),
          address: requiresDeliveryAddress ? deliveryAddress.trim() : "Pickup & Drop service request",
          total: cartTotal,
          items: cartItems,
          location: currentLocation,
          specialInstructions: specialInstructions.trim()
        })
      });
      const result: SavedOrder & { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save your order.");
      if (!Number.isInteger(result.id) || !Array.isArray(result.items)) throw new Error("Order saved, but its confirmation could not be loaded. Please contact the delivery team.");
      setPlacedOrder(result);
      if (whatsappWindow) whatsappWindow.location.href = orderWhatsAppUrl(result);
    } catch (error) {
      if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.close();
      setOrderSubmissionError(error instanceof Error ? error.message : "Could not save your order.");
    } finally {
      setOrderSubmitting(false);
    }
  };

  const loadVendorsForService = async (serviceName: string) => {
    const service = managedServices.find((item) => item.name === serviceName);
    if (!service?.id) {
      setVendorsByService((current) => ({ ...current, [serviceName]: [] }));
      return;
    }
    setVendorsLoadingByService((current) => ({ ...current, [serviceName]: true }));
    try {
      const response = await fetch(`${API_BASE}/services/${service.id}/vendors`);
      if (!response.ok) throw new Error("Could not load shops for this service.");
      const vendors = await response.json();
      setVendorsByService((current) => ({
        ...current,
        [serviceName]: vendors.map((vendor: { id: number; name: string; address: string; image_url?: string | null }) => ({
          id: vendor.id,
          name: vendor.name,
          address: vendor.address || "",
          image: vendor.image_url || "",
          items: []
        }))
      }));
    } finally {
      setVendorsLoadingByService((current) => ({ ...current, [serviceName]: false }));
    }
  };

  const readImageFile = (file: File | undefined, setImage: (image: string) => void) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMasterError("Choose an image file.");
      return;
    }
    setMasterError("");
    if (file.size > 2 * 1024 * 1024) {
      setMasterError("Images must be 2 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result || ""));
    reader.onerror = () => setMasterError("The selected image could not be read.");
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/auth/setup-status`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not check account setup.")))
      .then((result: { setupRequired: boolean }) => { if (active) setSetupRequired(result.setupRequired); })
      .catch(() => { if (active) setLoginError("Could not connect to the account service."); });

    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      fetch(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then((response) => response.ok ? response.json() : Promise.reject(new Error("Session expired")))
        .then((result: { user: AuthUser }) => { if (active) setAuthUser(result.user); })
        .catch(() => {
          window.localStorage.removeItem(AUTH_TOKEN_KEY);
          if (active) setAuthUser(null);
        });
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const syncScreen = () => {
      const currentHash = window.location.hash;
      setServicesScreen(currentHash === "#/services");
      setJobsScreen(currentHash === "#/jobs");
      setAboutScreen(currentHash === "#/about");
      setContactScreen(currentHash === "#/contact");
      const requestDashboard = currentHash === "#/admin-dashboard";
      const requestOrders = currentHash === "#/orders";
      setAdminDashboard(requestDashboard && loggedIn);
      setOrdersScreen(requestOrders && loggedIn && authUser?.role === "admin");
      if (requestDashboard && !loggedIn) setLoginOpen(true);
      if (requestDashboard && loggedIn) setLoginOpen(false);
      if (requestOrders && !loggedIn) setLoginOpen(true);
      if (requestOrders && loggedIn && authUser?.role === "admin") setLoginOpen(false);
      if (requestOrders && loggedIn && authUser?.role !== "admin") window.location.hash = "/admin-dashboard";
    };
    window.addEventListener("hashchange", syncScreen);
    syncScreen();
    return () => window.removeEventListener("hashchange", syncScreen);
  }, [loggedIn, authUser?.role]);

  useEffect(() => {
    if (!authUser) {
      setManagedUsers([]);
      return;
    }
    if (authUser.role !== "admin") return;
    fetch(`${API_BASE}/users`, { headers: authHeaders() })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not load user accounts.")))
      .then((users: ManagedUser[]) => setManagedUsers(users))
      .catch((error: Error) => setMasterError(error.message));
  }, [authUser]);

  useEffect(() => {
    if (!ordersScreen || authUser?.role !== "admin") {
      setOrdersLoading(false);
      return;
    }
    let active = true;
    setOrdersLoading(true);
    setOrdersError("");
    fetch(`${API_BASE}/orders`, { headers: authHeaders() })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Could not load orders (HTTP ${response.status}).`);
        return result;
      })
      .then((orders: SavedOrder[]) => {
        if (!Array.isArray(orders)) throw new Error("The orders API returned invalid data.");
        if (active) setOrdersList(orders);
      })
      .catch((error: Error) => { if (active) setOrdersError(error.message); })
      .finally(() => { if (active) setOrdersLoading(false); });
    return () => { active = false; };
  }, [ordersScreen, authUser?.id, authUser?.role, ordersRefresh]);

  useEffect(() => {
    let active = true;
    const loadServices = async () => {
      setServicesLoading(true);
      try {
        const response = await fetch(`${API_BASE}/services`);
        if (!response.ok) throw new Error("Could not load services from the database.");
        const services: Array<{ id: number; name: string; image_url: string | null; active: boolean }> = await response.json();
        if (!Array.isArray(services)) throw new Error("The services API returned invalid data.");
        if (!active) return;
        const loadedServices = services.map((service) => ({
          id: service.id,
          name: service.name,
          image: service.image_url || "",
          active: service.active
        }));
        setManagedServices(loadedServices);
        setServiceStatus(Object.fromEntries(services.map((service) => [service.name, service.active])));
        setShopMasterService((current) => services.some((service) => service.name === current) ? current : services[0]?.name || "");
        setItemsMasterService((current) => services.some((service) => service.name === current) ? current : services[0]?.name || "");
        setDashboardShopService((current) => services.some((service) => service.name === current) ? current : services[0]?.name || "");
        setVendorsByService({});
        setVendorsLoadingByService({});
      } catch (error) {
        if (active) setMasterError(error instanceof Error ? error.message : "Could not load services from the database.");
      } finally {
        if (active) setServicesLoading(false);
      }
    };
    void loadServices();
    return () => { active = false; };
  }, [authUser]);

  useEffect(() => {
    if (authUser?.role !== "admin") {
      setDashboardStats(null);
      setDashboardStatsLoading(false);
      return;
    }
    let active = true;
    setDashboardStatsLoading(true);
    fetch(`${API_BASE}/services/stats`, { headers: authHeaders() })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not load dashboard totals from the database.")))
      .then((stats: DashboardStats) => {
        if (!Number.isInteger(stats.services) || !Number.isInteger(stats.shops) || !Number.isInteger(stats.items)) {
          throw new Error("The dashboard totals API returned invalid data.");
        }
        if (active) setDashboardStats(stats);
      })
      .catch((error) => {
        if (active) setMasterError(error instanceof Error ? error.message : "Could not load dashboard totals from the database.");
      })
      .finally(() => { if (active) setDashboardStatsLoading(false); });
    return () => { active = false; };
  }, [authUser, dashboardStatsRefresh]);

  useEffect(() => {
    if (servicesLoading) return;
    const service = managedServices.find((item) => item.name === dashboardShopService);
    if (!service?.id) {
      setDashboardShops([]);
      setDashboardShopId(null);
      setDashboardItems([]);
      setDashboardShopsLoading(false);
      return;
    }

    let active = true;
    setDashboardShopsLoading(true);
    fetch(`${API_BASE}/services/${service.id}/vendors`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not load shops for the selected service.")))
      .then((vendors: Array<{ id: number; name: string; address: string; image_url?: string | null }>) => {
        if (!Array.isArray(vendors)) throw new Error("The shops API returned invalid data.");
        if (!active) return;
        const loadedShops = vendors.map((vendor) => ({
          id: vendor.id,
          name: vendor.name,
          address: vendor.address || "",
          image: vendor.image_url || "",
          items: []
        }));
        setDashboardShops(loadedShops);
        setDashboardShopId((current) => loadedShops.some((shop) => shop.id === current) ? current : loadedShops[0]?.id ?? null);
      })
      .catch((error) => { if (active) setMasterError(error instanceof Error ? error.message : "Could not load shops for the selected service."); })
      .finally(() => { if (active) setDashboardShopsLoading(false); });
    return () => { active = false; };
  }, [dashboardShopService, dashboardStatsRefresh, managedServices, servicesLoading]);

  useEffect(() => {
    if (dashboardShopId === null) {
      setDashboardItems([]);
      setDashboardItemsLoading(false);
      return;
    }

    let active = true;
    setDashboardItemsLoading(true);
    fetch(`${API_BASE}/services/vendors/${dashboardShopId}/items`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not load items for the selected shop.")))
      .then((items: ApiMenuItem[]) => {
        if (!Array.isArray(items)) throw new Error("The items API returned invalid data.");
        if (active) setDashboardItems(items.map(normalizeMenuItem));
      })
      .catch((error) => { if (active) setMasterError(error instanceof Error ? error.message : "Could not load items for the selected shop."); })
      .finally(() => { if (active) setDashboardItemsLoading(false); });
    return () => { active = false; };
  }, [dashboardShopId, dashboardStatsRefresh]);

  useEffect(() => {
    if (!shopMasterService) return;
    loadVendorsForService(shopMasterService).catch((error: Error) => setMasterError(error.message));
  }, [shopMasterService, managedServices]);

  useEffect(() => {
    if (!itemsMasterService) return;
    loadVendorsForService(itemsMasterService).catch((error: Error) => setMasterError(error.message));
  }, [itemsMasterService, managedServices]);

  const selectPublicService = async (serviceName: string) => {
    setPublicSelectedService(serviceName);
    setPublicSelectedVendor(null);
    setCartNotice("");
    try { await loadVendorsForService(serviceName); } catch (error) { setMasterError((error as Error).message); }
  };

  const addMedicineRequestToCart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const details = medicineDetails.trim();
    if (!isMedicineService(publicSelectedService)) return;
    if (!details) {
      setMedicineRequestError("Enter the required medicine details before adding this request.");
      return;
    }

    setCartItems((current) => [...current, {
      key: `medicine-request-${Date.now()}`,
      itemId: 0,
      vendorId: 0,
      serviceName: publicSelectedService,
      vendorName: "Medicine request",
      name: "Medicine request",
      price: "0",
      quantityInfo: details,
      quantity: 1,
      customRequest: "medicine",
      prescriptionAttachment: prescriptionAttachment || undefined
    }]);
    setMedicineDetails("");
    setPrescriptionAttachment(null);
    setPrescriptionAttachmentError("");
    setMedicineRequestError("");
    setCartNotice("Medicine request added to cart.");
    setCartOpen(true);
    setPlacedOrder(null);
  };

  const addItemRequestToCart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const category = getItemRequestCategory(publicSelectedService);
    const details = itemRequestDetails.trim();
    if (!category) return;
    if (!details) {
      setItemRequestError(`Enter the ${ITEM_REQUEST_LABELS[category].title.toLowerCase()} and quantities you need.`);
      return;
    }

    const requestTitle = `${ITEM_REQUEST_LABELS[category].title} request`;
    setCartItems((current) => [...current, {
      key: `${category}-request-${Date.now()}`,
      itemId: 0,
      vendorId: 0,
      serviceName: publicSelectedService,
      vendorName: requestTitle,
      name: requestTitle,
      price: "0",
      quantityInfo: details,
      quantity: 1,
      customRequest: "item-request"
    }]);
    setItemRequestDetails("");
    setItemRequestError("");
    setCartNotice(`${requestTitle} added to cart.`);
    setCartOpen(true);
    setPlacedOrder(null);
  };

  const attachPrescription = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setPrescriptionAttachmentError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) {
      setPrescriptionAttachmentError("Attach a JPG, PNG, WEBP image or PDF file.");
      return;
    }
    if (file.size > 1_500_000) {
      setPrescriptionAttachmentError("Prescription file must be smaller than 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      setPrescriptionAttachment({ name: file.name, type: file.type, dataUrl: reader.result });
    };
    reader.onerror = () => setPrescriptionAttachmentError("Could not read the selected file. Please try again.");
    reader.readAsDataURL(file);
  };

  const addPickupDropRequestToCart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isPickupDropService(publicSelectedService)) return;
    if (!pickupDetails.trim() || !dropDetails.trim()) {
      setPickupDropError("Enter both pickup and drop details.");
      return;
    }
    if (!pickupLocation || !dropLocation) {
      if (!pickupLocation) setPickupLocationError("Capture the pickup location before adding to cart.");
      if (!dropLocation) setDropLocationError("Capture the drop location before adding to cart.");
      setPickupDropError("Capture both pickup and drop locations before adding to cart.");
      return;
    }

    setCartItems((current) => [...current, {
      key: `pickup-drop-${Date.now()}`,
      itemId: 0,
      vendorId: 0,
      serviceName: publicSelectedService,
      vendorName: "Pickup & Drop",
      name: "Pickup & Drop request",
      price: "0",
      quantityInfo: "",
      quantity: 1,
      customRequest: "pickup-drop",
      pickupDetails: pickupDetails.trim(),
      dropDetails: dropDetails.trim(),
      pickupLocation,
      dropLocation
    }]);
    setPickupDetails("");
    setDropDetails("");
    setPickupLocation(null);
    setDropLocation(null);
    setPickupLocationError("");
    setDropLocationError("");
    setPickupDropError("");
    setCartNotice("Pickup & Drop request added to cart.");
    setCartOpen(true);
    setPlacedOrder(null);
  };

  const openServices = () => {
    setAdminDashboard(false);
    setOrdersScreen(false);
    setServicesScreen(true);
    setJobsScreen(false);
    setAboutScreen(false);
    setContactScreen(false);
    setPublicSelectedService("");
    setPublicSelectedVendor(null);
    setActiveVendorId(null);
    setCartNotice("");
    setCartOpen(false);
    setMenuOpen(false);
    window.location.hash = "/services";
  };

  const openAbout = () => {
    setAdminDashboard(false);
    setOrdersScreen(false);
    setServicesScreen(false);
    setJobsScreen(false);
    setAboutScreen(true);
    setContactScreen(false);
    setPublicSelectedService("");
    setPublicSelectedVendor(null);
    setMenuOpen(false);
    window.location.hash = "/about";
  };

  const openOrders = () => {
    setAdminDashboard(false);
    setOrdersScreen(true);
    setServicesScreen(false);
    setJobsScreen(false);
    setContactScreen(false);
    setMenuOpen(false);
    window.location.hash = "/orders";
  };

  const scrollDeliverySlider = (direction: "previous" | "next") => {
    const slider = deliverySliderRef.current;
    if (!slider) return;
    const maxScroll = slider.scrollWidth - slider.clientWidth;
    if (direction === "next" && slider.scrollLeft >= maxScroll - 1) {
      slider.scrollTo({ left: 0, behavior: "smooth" });
    } else if (direction === "previous" && slider.scrollLeft <= 1) {
      slider.scrollTo({ left: maxScroll, behavior: "smooth" });
    } else {
      slider.scrollBy({
        left: (direction === "next" ? 1 : -1) * slider.clientWidth * 0.8,
        behavior: "smooth"
      });
    }
  };

  useEffect(() => {
    if (deliverySliderPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const intervalId = window.setInterval(() => {
      const slider = deliverySliderRef.current;
      if (!slider) return;
      const maxScroll = slider.scrollWidth - slider.clientWidth;
      if (slider.scrollLeft >= maxScroll - 1) {
        slider.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        slider.scrollBy({ left: slider.clientWidth * 0.8, behavior: "smooth" });
      }
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [deliverySliderPaused]);

  const submitContact = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    event.currentTarget.reset();
  };

  const openAddService = () => {
    setEditingService(null);
    setServiceName("");
    setServiceImage("");
    setServiceModalOpen(true);
  };

  const openEditService = (name: string, image: string) => {
    setEditingService(name);
    setServiceName(name);
    setServiceImage(image);
    setServiceModalOpen(true);
  };

  const saveService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = serviceName.trim();
    if (!name) return;
    if (editingService) {
      const existing = managedServices.find((service) => service.name === editingService);
      if (existing?.id) {
        const response = await fetch(`${API_BASE}/services/${existing.id}`, { method: "PUT", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ name, imageUrl: serviceImage, active: serviceStatus[editingService] !== false }) });
        if (!response.ok) {
          setMasterError("Could not save service changes.");
          return;
        }
      }
      setManagedServices((current) => current.map((service) => service.name === editingService ? { ...service, name, image: serviceImage } : service));
      if (shopMasterService === editingService) setShopMasterService(name);
      if (itemsMasterService === editingService) setItemsMasterService(name);
      if (dashboardShopService === editingService) setDashboardShopService(name);
      setServiceStatus((current) => {
        const updated = { ...current, [name]: current[editingService] ?? true };
        delete updated[editingService];
        return updated;
      });
      setVendorsByService((current) => {
        const updated = { ...current };
        if (editingService in updated) {
          updated[name] = updated[editingService];
          delete updated[editingService];
        }
        return updated;
      });
    } else {
      const response = await fetch(`${API_BASE}/services`, { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ name, imageUrl: serviceImage, active: true }) });
      if (!response.ok) {
        setMasterError("Could not add this service.");
        return;
      }
      const created = await response.json();
      setManagedServices((current) => [...current, { id: created.id, name: created.name, image: created.image_url || "" }]);
      setServiceStatus((current) => ({ ...current, [name]: true }));
      setDashboardShopService((current) => current || created.name);
    }
    setServiceModalOpen(false);
    refreshDashboardStats();
  };

  const deleteService = async (name: string) => {
    if (!window.confirm(`Delete ${name} service?`)) return;
    const existing = managedServices.find((service) => service.name === name);
    if (existing?.id) {
      const response = await fetch(`${API_BASE}/services/${existing.id}`, { method: "DELETE", headers: authHeaders() });
      if (!response.ok) {
        setMasterError("Could not delete this service.");
        return;
      }
    }
    const remainingServices = managedServices.filter((service) => service.name !== name);
    setManagedServices(remainingServices);
    setShopMasterService((current) => current === name ? remainingServices[0]?.name || "" : current);
    setItemsMasterService((current) => current === name ? remainingServices[0]?.name || "" : current);
    setDashboardShopService((current) => current === name ? remainingServices[0]?.name || "" : current);
    setItemsMasterVendorId(null);
    setActiveVendorId(null);
    setVendorsByService((current) => {
      const updated = { ...current };
      delete updated[name];
      return updated;
    });
    setServiceStatus((current) => {
      const updated = { ...current };
      delete updated[name];
      return updated;
    });
    refreshDashboardStats();
  };

  const openVendorManager = async (service: string) => {
    setVendorService(service);
    setEditingVendorId(null);
    setVendorName("");
    setVendorAddress("");
    setVendorImage("");
    setActiveVendorId(null);
    setMasterError("");
    setVendorModalOpen(true);
    try {
      await loadVendorsForService(service);
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : "Could not load shops.");
    }
  };

  const saveVendor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = vendorName.trim();
    if (!name) return;
    const managed = managedServices.find((item) => item.name === vendorService);
    let apiVendor: Vendor | undefined;
    if (managed?.id) {
      const url = editingVendorId ? `${API_BASE}/services/vendors/${editingVendorId}` : `${API_BASE}/services/${managed.id}/vendors`;
      try {
        const response = await fetch(url, { method: editingVendorId ? "PUT" : "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ name, address: vendorAddress, imageUrl: vendorImage }) });
        if (!response.ok) throw new Error("Could not save this shop.");
        const saved = await response.json();
        if (!editingVendorId) {
          apiVendor = { id: saved.id, name: saved.name, address: saved.address || "", image: saved.image_url || "", items: [] };
        }
      } catch (error) {
        setMasterError(error instanceof Error ? error.message : "Could not save this shop.");
        return;
      }
    }
    setVendorsByService((current) => {
      const vendors = current[vendorService] || [];
      if (editingVendorId) {
        return { ...current, [vendorService]: vendors.map((vendor) => vendor.id === editingVendorId ? { ...vendor, name, address: vendorAddress, image: vendorImage } : vendor) };
      }
      return { ...current, [vendorService]: [...vendors, apiVendor || { id: Date.now(), name, address: vendorAddress, image: vendorImage, items: [] }] };
    });
    setEditingVendorId(null);
    setVendorName("");
    setVendorAddress("");
    setVendorImage("");
    setVendorModalOpen(false);
    setMasterError("");
    refreshDashboardStats();
  };

  const editVendor = (vendor: Vendor, serviceName = vendorService) => {
    setVendorService(serviceName);
    setEditingVendorId(vendor.id);
    setVendorName(vendor.name);
    setVendorAddress(vendor.address);
    setVendorImage(vendor.image || "");
    setMasterError("");
    setVendorModalOpen(true);
  };

  const deleteVendor = async (vendorId: number, serviceName = vendorService) => {
    if (!window.confirm("Delete this shop/restaurant?")) return;
    const response = await fetch(`${API_BASE}/services/vendors/${vendorId}`, { method: "DELETE", headers: authHeaders() });
    if (!response.ok) {
      setMasterError("Could not delete this shop.");
      return;
    }
    setVendorsByService((current) => ({ ...current, [serviceName]: (current[serviceName] || []).filter((vendor) => vendor.id !== vendorId) }));
    if (activeVendorId === vendorId) setActiveVendorId(null);
    if (itemsMasterVendorId === vendorId) {
      setItemsMasterVendorId(null);
      setItemFormOpen(false);
    }
    refreshDashboardStats();
  };

  const saveMenuItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const name = menuItemName.trim();
    if (!name || activeVendorId === null) return;
    const url = editingMenuItemId ? `${API_BASE}/services/items/${editingMenuItemId}` : `${API_BASE}/services/vendors/${activeVendorId}/items`;
    let saved: ApiMenuItem;
    try {
      const response = await fetch(url, { method: editingMenuItemId ? "PUT" : "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ name, price: menuItemPrice || 0, quantityInfo: menuItemQuantityInfo, imageUrl: menuItemImage, category: menuItemCategory }) });
      if (!response.ok) throw new Error("Could not save this item.");
      saved = await response.json();
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : "Could not save this item.");
      return;
    }
    setVendorsByService((current) => ({
      ...current,
      [vendorService]: (current[vendorService] || []).map((vendor) => {
        if (vendor.id !== activeVendorId) return vendor;
        if (editingMenuItemId) {
          return { ...vendor, items: vendor.items.map((item) => item.id === editingMenuItemId ? normalizeMenuItem(saved) : item) };
        }
        return { ...vendor, items: [...vendor.items, normalizeMenuItem(saved)] };
      })
    }));
    setEditingMenuItemId(null);
    setMenuItemName("");
    setMenuItemPrice("");
    setMenuItemQuantityInfo("");
    setMenuItemImage("");
    setMenuItemCategory(itemsMasterCategory === "All" ? "Food" : itemsMasterCategory);
    setItemFormOpen(false);
    setMasterError("");
    formElement.reset();
    refreshDashboardStats();
  };

  const editMenuItem = (item: MenuItem) => {
    setEditingMenuItemId(item.id);
    setMenuItemName(item.name);
    setMenuItemPrice(item.price);
    setMenuItemQuantityInfo(item.quantityInfo);
    setMenuItemImage(item.image || "");
    setMenuItemCategory(item.category);
    setItemFormOpen(true);
  };

  const closeItemForm = () => {
    setEditingMenuItemId(null);
    setMenuItemName("");
    setMenuItemPrice("");
    setMenuItemQuantityInfo("");
    setMenuItemImage("");
    setMenuItemCategory(itemsMasterCategory === "All" ? "Food" : itemsMasterCategory);
    setItemFormOpen(false);
  };

  const deleteMenuItem = async (itemId: number) => {
    if (activeVendorId === null) return;
    const response = await fetch(`${API_BASE}/services/items/${itemId}`, { method: "DELETE", headers: authHeaders() });
    if (!response.ok) {
      setMasterError("Could not delete this item.");
      return;
    }
    setVendorsByService((current) => ({
      ...current,
      [vendorService]: (current[vendorService] || []).map((vendor) =>
        vendor.id === activeVendorId ? { ...vendor, items: vendor.items.filter((item) => item.id !== itemId) } : vendor
      )
    }));
    refreshDashboardStats();
  };

  const updateMenuItemAvailability = async (item: MenuItem, inStock: boolean) => {
    if (item.inStock === inStock || updatingMenuItemIds.includes(item.id)) return;
    setUpdatingMenuItemIds((current) => [...current, item.id]);
    try {
      const response = await fetch(`${API_BASE}/services/items/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          name: item.name,
          price: item.price,
          quantityInfo: item.quantityInfo,
          imageUrl: item.image || "",
          category: item.category,
          inStock
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update item availability.");
      const updatedItem = normalizeMenuItem(result);
      setVendorsByService((current) => Object.fromEntries(
        Object.entries(current).map(([serviceName, vendors]) => [
          serviceName,
          vendors.map((vendor) => ({
            ...vendor,
            items: vendor.items.map((entry) => entry.id === item.id ? updatedItem : entry)
          }))
        ])
      ));
      setDashboardItems((current) => current.map((entry) => entry.id === item.id ? updatedItem : entry));
      setMasterError("");
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : "Could not update item availability.");
    } finally {
      setUpdatingMenuItemIds((current) => current.filter((id) => id !== item.id));
    }
  };

  const selectVendor = async (vendorId: number, serviceName = vendorService) => {
    if (activeVendorId === vendorId) {
      setActiveVendorId(null);
      return;
    }
    setActiveVendorId(vendorId);
    setVendorService(serviceName);
    try {
      const response = await fetch(`${API_BASE}/services/vendors/${vendorId}/items`);
      if (!response.ok) return;
      const items = await response.json();
      setVendorsByService((current) => ({
        ...current,
        [serviceName]: (current[serviceName] || []).map((vendor) =>
          vendor.id === vendorId
            ? { ...vendor, items: items.map(normalizeMenuItem) }
            : vendor
        )
      }));
    } catch { /* keep local items */ }
  };

  const selectItemsMasterVendor = async (vendorId: number | null) => {
    setItemsMasterVendorId(vendorId);
    setEditingMenuItemId(null);
    setMenuItemName("");
    setMenuItemPrice("");
    setMenuItemQuantityInfo("");
    setMenuItemImage("");
    setMenuItemCategory(itemsMasterCategory === "All" ? "Food" : itemsMasterCategory);
    setItemFormOpen(false);
    setMasterError("");
    if (vendorId === null) {
      setActiveVendorId(null);
      setItemsLoading(false);
      return;
    }

    setActiveVendorId(vendorId);
    setVendorService(itemsMasterService);
    setItemsLoading(true);
    try {
      const response = await fetch(`${API_BASE}/services/vendors/${vendorId}/items`);
      if (!response.ok) throw new Error("Could not load items for this shop.");
      const items = await response.json();
      setVendorsByService((current) => ({
        ...current,
        [itemsMasterService]: (current[itemsMasterService] || []).map((vendor) =>
          vendor.id === vendorId
            ? {
                ...vendor,
              items: items.map(normalizeMenuItem)
              }
            : vendor
        )
      }));
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : "Could not load items for this shop.");
    } finally {
      setItemsLoading(false);
    }
  };

  const toggleServiceStatus = async (service: ManagedService) => {
    const active = !serviceStatus[service.name];
    if (service.id) {
      try {
        const response = await fetch(`${API_BASE}/services/${service.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({ name: service.name, imageUrl: service.image, active })
        });
        if (!response.ok) throw new Error("Could not update service status.");
      } catch (error) {
        setMasterError(error instanceof Error ? error.message : "Could not update service status.");
        return;
      }
    }
    setServiceStatus((current) => ({ ...current, [service.name]: active }));
    setMasterError("");
  };

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") || "").trim();
    const password = String(form.get("password") || "");
    const selectedRole = String(form.get("role") || "admin");
    try {
      const response = await fetch(`${API_BASE}/auth/${setupRequired ? "setup" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setupRequired ? { username, password } : { username, password, role: selectedRole })
      });
      const result = await response.json();
      if (!response.ok) {
        setLoginError(result.error || "Could not sign in.");
        return;
      }
      window.localStorage.setItem(AUTH_TOKEN_KEY, result.token);
      setAuthUser(result.user);
      setSetupRequired(false);
      setLoginError("");
      setMasterError("");
      setLoginOpen(false);
      setAdminDashboard(true);
      window.location.hash = "/admin-dashboard";
    } catch (error) {
      setLoginError(error instanceof TypeError
        ? "Cannot reach the account service. Ensure the backend is running on port 5000 and try again."
        : error instanceof Error ? error.message : "Could not connect to the account service.");
    }
  };

  const logout = async () => {
    try {
      await fetch(`${API_BASE}/auth/logout`, { method: "POST", headers: authHeaders() });
    } finally {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      setAuthUser(null);
      setAdminDashboard(false);
      setLoginOpen(false);
      window.location.hash = "/";
    }
  };

  const editManagedUser = (user: ManagedUser) => {
    setEditingUserId(user.id);
    setUserName(user.username);
    setUserPassword("");
    setUserRole(user.role);
    setUserActive(user.active);
    setMasterError("");
    setUserModalOpen(true);
  };

  const canDeactivateManagedUser = (user: ManagedUser) =>
    user.id !== authUser?.id &&
    !(user.role === "admin" && user.active && managedUsers.filter((entry) => entry.role === "admin" && entry.active).length <= 1);

  const updateManagedUserStatus = async (user: ManagedUser, active: boolean) => {
    if (user.active === active || userStatusUpdatingIds.includes(user.id)) return;
    if (!active && !canDeactivateManagedUser(user)) return;
    setUserStatusUpdatingIds((current) => [...current, user.id]);
    try {
      const response = await fetch(`${API_BASE}/users/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ username: user.username, role: user.role, active })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this account's status.");
      setManagedUsers((current) => current.map((entry) => entry.id === user.id ? result : entry));
      setMasterError("");
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : "Could not update this account's status.");
    } finally {
      setUserStatusUpdatingIds((current) => current.filter((id) => id !== user.id));
    }
  };

  const openAddUser = (role: AccountRole) => {
    setEditingUserId(null);
    setUserName("");
    setUserPassword("");
    setUserRole(role);
    setUserActive(true);
    setMasterError("");
    setUserModalOpen(true);
  };

  const resetUserForm = () => {
    setUserModalOpen(false);
    setEditingUserId(null);
    setUserName("");
    setUserPassword("");
    setUserRole("stock_manager");
    setUserActive(true);
  };

  const saveManagedUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const username = userName.trim();
    if (!username || (!editingUserId && userPassword.length < 8) || (userPassword && userPassword.length < 8)) {
      setMasterError("Enter a username and a password of at least 8 characters.");
      return;
    }
    const body = {
      username,
      role: userRole,
      active: userActive,
      ...(userPassword ? { password: userPassword } : {})
    };
    const url = editingUserId ? `${API_BASE}/users/${editingUserId}` : `${API_BASE}/users`;
    try {
      const response = await fetch(url, {
        method: editingUserId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(body)
      });
      const result = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(result?.error || "Could not save this account.");
      if (result) {
        setManagedUsers((current) => editingUserId
          ? current.map((user) => user.id === editingUserId ? result : user)
          : [...current, result]);
        if (editingUserId === authUser?.id) {
          setAuthUser((current) => current ? { ...current, username: result.username } : current);
        }
      }
      const changedCurrentPassword = editingUserId === authUser?.id && Boolean(userPassword);
      resetUserForm();
      setMasterError("");
      if (changedCurrentPassword) await logout();
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : "Could not save this account.");
    }
  };

  const deleteManagedUser = async (user: ManagedUser) => {
    if (!window.confirm(`Delete the ${accountRoleLabel(user.role)} account "${user.username}"?`)) return;
    try {
      const response = await fetch(`${API_BASE}/users/${user.id}`, { method: "DELETE", headers: authHeaders() });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not delete this account.");
      }
      setManagedUsers((current) => current.filter((entry) => entry.id !== user.id));
      setMasterError("");
      if (editingUserId === user.id) resetUserForm();
    } catch (error) {
      setMasterError(error instanceof Error ? error.message : "Could not delete this account.");
    }
  };

  return (
    <>
      <header className="header">
        <a className="brand" href="#home" aria-label="Ring4Delivery home">
          <img className="brand-icon" src="/assets/delivery-rider.webp" alt="" />
          <span>Ring<span>4</span>Delivery <small>Daily essential delivery service</small></span>
        </a>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">☰</button>
        <nav className={menuOpen ? "nav open" : "nav"}>
          <a href="#/" onClick={() => { setServicesScreen(false); setJobsScreen(false); setAboutScreen(false); setContactScreen(false); setMenuOpen(false); }}>Home</a>
          <a href="#/services" onClick={openServices}>Start Order</a>
          <a href="#/jobs" onClick={() => {
            setAdminDashboard(false);
            setServicesScreen(false);
            setJobsScreen(true);
            setAboutScreen(false);
            setContactScreen(false);
            setMenuOpen(false);
          }}>Jobs</a>
          <a href="#/about" onClick={openAbout}>About us</a>
          <a href="#/contact" onClick={() => {
            setAdminDashboard(false);
            setServicesScreen(false);
            setJobsScreen(false);
            setAboutScreen(false);
            setContactScreen(true);
            setMenuOpen(false);
          }}>Contact us</a>
          <SocialLinks className="header-socials" />
        </nav>
        <button className="login-icon" type="button" title="Admin / Stock Master Login" aria-label="Admin / Stock Master Login" onClick={() => { setLoginError(""); setLoginOpen(true); }}>👤</button>
        <button className="cart" type="button" aria-label={`${cartCount} ${cartCount === 1 ? "item" : "items"} in cart`} aria-expanded={cartOpen} onClick={() => {
          setCartOpen(true);
        }}>🛒 <b>{cartCount}</b></button>
      </header>

      {cartOpen && (
        <div className="cart-overlay" onClick={() => setCartOpen(false)}>
          <section className="cart-panel" role="dialog" aria-modal="true" aria-labelledby="cart-title" onClick={(event) => event.stopPropagation()}>
            <div className="cart-panel-header">
              <div>
                <p className="eyebrow">YOUR ORDER</p>
                <h2 id="cart-title">Shopping cart <small>({cartCount})</small></h2>
                {cartItems.length > 0 && !placedOrder && <button className="cart-clear" type="button" onClick={clearCart}>Clear cart</button>}
              </div>
              <button className="cart-close" type="button" aria-label="Close cart" onClick={() => setCartOpen(false)}>×</button>
            </div>
            {cartItems.length ? (
              <>
                <div className="cart-item-list">
                  {cartItems.map((item) => (
                    <article className="cart-item-row" key={item.key}>
                      {item.image ? <img src={item.image} alt="" /> : <div className="cart-item-placeholder">Item</div>}
                      <div className="cart-item-details">
                        <b>{item.name}</b>
                        <small>{item.customRequest === "pickup-drop" ? item.serviceName : `${item.vendorName} · ${item.serviceName}`}</small>
                        {item.quantityInfo && <small>{item.quantityInfo}</small>}
                        {item.pickupDetails && <small>Pickup: {item.pickupDetails}</small>}
                        {item.pickupLocation && <small><a className="cart-request-location" href={`https://www.google.com/maps?q=${item.pickupLocation.latitude},${item.pickupLocation.longitude}`} target="_blank" rel="noreferrer">View pickup location</a></small>}
                        {item.dropDetails && <small>Drop: {item.dropDetails}</small>}
                        {item.dropLocation && <small><a className="cart-request-location" href={`https://www.google.com/maps?q=${item.dropLocation.latitude},${item.dropLocation.longitude}`} target="_blank" rel="noreferrer">View drop location</a></small>}
                        {item.prescriptionAttachment && <small>Prescription / receipt: <a className="cart-request-location" href={item.prescriptionAttachment.dataUrl} target="_blank" rel="noreferrer">{item.prescriptionAttachment.name}</a></small>}
                        <strong className={item.customRequest ? "" : "currency-amount"}>{item.customRequest ? "Price to be confirmed" : `${formatCurrency(item.price)} each`}</strong>
                        {item.shopDetails && <small>Shop details: {item.shopDetails}</small>}
                      </div>
                      <div className="cart-item-controls">
                        {item.customRequest
                          ? <span className="cart-custom-request-label">Custom request</span>
                          : <div className="cart-item-quantity" aria-label={`Quantity for ${item.name}`}>
                              <button type="button" aria-label={`Decrease ${item.name} cart quantity`} disabled={Boolean(placedOrder) || item.quantity <= 1} onClick={() => updateCartQuantity(item.key, item.quantity - 1)}>−</button>
                              <span aria-live="polite">{item.quantity}</span>
                              <button type="button" aria-label={`Increase ${item.name} cart quantity`} disabled={Boolean(placedOrder)} onClick={() => updateCartQuantity(item.key, item.quantity + 1)}>+</button>
                            </div>}
                        {!placedOrder && <button className="cart-remove" type="button" onClick={() => removeCartItem(item.key)}>Remove</button>}
                      </div>
                    </article>
                  ))}
                </div>
                <div className="cart-total">
                  <div className="cart-price-breakdown" aria-label="Item price details">
                    <strong className="cart-price-heading">Price details</strong>
                    {cartItems.map((item) => (
                      <div className="cart-price-row" key={item.key}>
                        <span>{item.name} × {item.quantity}</span>
                        <strong className={item.customRequest ? "" : "currency-amount"}>{cartPriceLabel(item)}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="cart-total-quantity"><span>Quantity</span><strong>{cartCount} {cartCount === 1 ? "item" : "items"}</strong></div>
                  <p className="cart-delivery-note">Delivery charges will apply based on distance and are not included in the item total.</p>
                  <div className="cart-total-main"><span>{hasMedicineRequest || itemRequestServices.length > 0 || hasPickupDropRequest ? "Known item total" : "Total Amount"}</span><strong className="currency-amount">{formatCurrency(cartTotal)}</strong></div>
                  {hasMedicineRequest && <p className="cart-delivery-note">Medicine request prices will be confirmed by the pharmacy. The shown total excludes these requests.</p>}
                  {itemRequestServices.map((serviceName) => <p className="cart-delivery-note" key={serviceName}>{serviceName} request prices will be confirmed by the shop. The shown total excludes these requests.</p>)}
                  {hasPickupDropRequest && <p className="cart-delivery-note">Pickup &amp; Drop service pricing will be confirmed by the delivery team. The shown total excludes this request.</p>}
                </div>
                {placedOrder ? (
                  <section className="cart-order-confirmation" role="status" aria-live="polite">
                    <span className="cart-order-confirmation-icon" aria-hidden="true">✓</span>
                    <h3>Order placed successfully!</h3>
                    <p>Order <b>#{placedOrder.id}</b> has been saved. Our delivery team will contact you shortly.</p>
                    {whatsappPopupBlocked
                      ? <p className="cart-location-error" role="alert">WhatsApp did not open automatically. Use the button below to open your order message.</p>
                      : <p role="status">WhatsApp opened with your order details. Review the message and tap Send.</p>}
                    <div className="cart-confirmation-details">
                      <p><b>Customer</b><span>{placedOrder.customer_name} · {placedOrder.phone}</span></p>
                      <p><b>Address</b><span>{placedOrder.address}</span></p>
                      {placedOrder.location && <p><b>Live location</b><a href={`https://www.google.com/maps?q=${placedOrder.location.latitude},${placedOrder.location.longitude}`} target="_blank" rel="noreferrer">View map</a></p>}
                    </div>
                    <a className="order-whatsapp-button" href={orderWhatsAppUrl(placedOrder)} target="_blank" rel="noopener noreferrer">Send order details on WhatsApp</a>
                    <button className="primary-button" type="button" onClick={() => { clearCart(); openServices(); }}>Start another order</button>
                  </section>
                ) : <form className="cart-checkout-form" onSubmit={submitOrder} onChange={() => setOrderSubmissionError("")}>
                  <h3>{requiresDeliveryAddress ? "Delivery details" : "Contact details"}</h3>
                  <label>Customer name
                    <input name="customerName" autoComplete="name" required value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
                  </label>
                  <label>Mobile number
                    <input name="customerPhone" type="tel" inputMode="numeric" autoComplete="tel" pattern="[0-9]{10}" maxLength={10} title="Enter a 10-digit mobile number." required value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} />
                  </label>
                  {requiresDeliveryAddress && <>
                    <label className="cart-form-wide">Delivery address <span className="required-indicator" aria-hidden="true">*</span>
                      <textarea name="deliveryAddress" autoComplete="street-address" required value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} placeholder="House number, street, area, town" />
                    </label>
                    <div className="cart-location-field cart-form-wide" role="group" aria-label="Required current location">
                      <div><b>Current location <span className="required-indicator" aria-hidden="true">*</span></b><small>Required GPS pin for delivery.</small></div>
                      <button className="secondary-button" type="button" aria-label="Capture required current location" onClick={captureCurrentLocation} disabled={locationLoading}>
                        {locationLoading ? "Capturing..." : currentLocation ? "Refresh location" : "Capture location"}
                      </button>
                    </div>
                    {locationError && <p className="cart-location-error cart-form-wide" role="alert">{locationError}</p>}
                    {currentLocation && <p className="cart-location-success cart-form-wide" role="status">
                      Location captured ({currentLocation.latitude.toFixed(5)}, {currentLocation.longitude.toFixed(5)}).{" "}
                      <a href={`https://www.google.com/maps?q=${currentLocation.latitude},${currentLocation.longitude}`} target="_blank" rel="noreferrer">View map</a>
                    </p>}
                  </>}
                  <label className="cart-form-wide">Special instructions
                    <textarea name="specialInstructions" value={specialInstructions} onChange={(event) => setSpecialInstructions(event.target.value)} placeholder="Landmark, preferred delivery notes, etc. (optional)" />
                  </label>
                  {orderSubmissionError && <p className="cart-location-error cart-form-wide" role="alert">{orderSubmissionError}</p>}
                  <button className="primary-button cart-place-order cart-form-wide" type="submit" disabled={orderSubmitting}>{orderSubmitting ? "Placing order..." : "Place order"}</button>
                </form>}
              </>
            ) : (
              <div className="cart-empty">
                <strong>Your cart is empty</strong>
                <p>Add items from a shop to place your order.</p>
                <button className="primary-button" type="button" onClick={openServices}>Browse services</button>
              </div>
            )}
          </section>
        </div>
      )}

      {loginOpen && (
        <div className="login-overlay" onClick={() => setLoginOpen(false)}>
          {loggedIn ? (
            <div className="login-panel" onClick={(event) => event.stopPropagation()}>
              <button className="login-close" type="button" aria-label="Close login" onClick={() => setLoginOpen(false)}>×</button>
              <span className="login-avatar">✓</span>
              <p className="eyebrow">LOGIN SUCCESSFUL</p>
              <h2>Welcome, {authUser?.username}</h2>
              <p>{authUser?.role === "admin" ? "Admin · Full application access" : authUser?.role === "stock_manager" ? "Stock Manager · Item Master access" : "Delivery Boy · Delivery dashboard access"}</p>
              <button className="primary-button" type="button" onClick={logout}>Logout</button>
            </div>
          ) : (
          <form className="login-panel" onSubmit={submitLogin} onClick={(event) => event.stopPropagation()}>
            <button className="login-close" type="button" aria-label="Close login" onClick={() => setLoginOpen(false)}>×</button>
            <span className="login-avatar">👤</span>
            <p className="eyebrow">{setupRequired ? "FIRST-TIME SETUP" : "ACCOUNT LOGIN"}</p>
            <h2>{setupRequired ? "Create the first Admin account" : "Admin / Stock Manager / Delivery Boy Login"}</h2>
            {setupRequired && <p>Create a secure Admin account to initialize application access.</p>}
            {!setupRequired && <label>Login as<select name="role" defaultValue="admin"><option value="admin">Admin</option><option value="stock_manager">Stock Manager</option><option value="delivery_boy">Delivery Boy</option></select></label>}
            <label>Username<input name="username" required minLength={3} maxLength={80} placeholder="Enter username" /></label>
            <label>Password<input name="password" required minLength={setupRequired ? 8 : undefined} type="password" placeholder={setupRequired ? "At least 8 characters" : "Enter password"} /></label>
            {loginError && <p className="login-error">{loginError}</p>}
            <button className="primary-button" type="submit">{setupRequired ? "Create Admin Account" : "Login →"}</button>
          </form>
          )}
        </div>
      )}

      {userModalOpen && (
        <div className="login-overlay" onClick={resetUserForm}>
          <form className="login-panel" onSubmit={saveManagedUser} onClick={(event) => event.stopPropagation()}>
            <button className="login-close" type="button" aria-label="Close account form" onClick={resetUserForm}>×</button>
            <p className="eyebrow">ADMIN MASTER</p>
            <h2>{editingUserId ? "Edit Account" : `Create ${accountRoleLabel(userRole)} Account`}</h2>
            <label>Username<input required minLength={3} maxLength={80} value={userName} onChange={(event) => setUserName(event.target.value)} /></label>
            <label>Role<select value={userRole} onChange={(event) => setUserRole(event.target.value as AccountRole)}><option value="admin">Admin</option><option value="stock_manager">Stock Manager</option><option value="delivery_boy">Delivery Boy</option></select></label>
            <label>Password<input type="password" minLength={8} required={!editingUserId} value={userPassword} onChange={(event) => setUserPassword(event.target.value)} placeholder={editingUserId ? "Leave blank to keep current" : "At least 8 characters"} /></label>
            <label className="account-active"><input type="checkbox" checked={userActive} onChange={(event) => setUserActive(event.target.checked)} /> Active account</label>
            {masterError && <p className="master-error" role="alert">{masterError}</p>}
            <button type="submit" className="primary-button">{editingUserId ? "Save Account" : "Create Account"}</button>
          </form>
        </div>
      )}

      {serviceModalOpen && (
        <div className="login-overlay" onClick={() => setServiceModalOpen(false)}>
          <form className="login-panel" onSubmit={saveService} onClick={(event) => event.stopPropagation()}>
            <button className="login-close" type="button" aria-label="Close" onClick={() => setServiceModalOpen(false)}>×</button>
            <p className="eyebrow">SERVICE CONTROL</p>
            <h2>{editingService ? "Edit Service" : "Add Service"}</h2>
            <label>Service name<input required value={serviceName} onChange={(event) => setServiceName(event.target.value)} /></label>
            <label>Logo image URL<input value={serviceImage} onChange={(event) => setServiceImage(event.target.value)} placeholder="https://..." /></label>
            <label>Or upload logo image<input type="file" accept="image/*" onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setServiceImage(String(reader.result || ""));
              reader.readAsDataURL(file);
            }} /></label>
            {serviceImage && <img className="service-image-preview" src={serviceImage} alt="Service preview" />}
            <button className="primary-button" type="submit">Save Service</button>
          </form>
        </div>
      )}

      {vendorModalOpen && (
        <div className="login-overlay" onClick={() => setVendorModalOpen(false)}>
          <form className="login-panel" onSubmit={saveVendor} onClick={(event) => event.stopPropagation()}>
            <button className="login-close" type="button" aria-label="Close" onClick={() => setVendorModalOpen(false)}>×</button>
            <p className="eyebrow">SHOP / RESTAURANT MASTER · {vendorService}</p>
            <h2>{editingVendorId ? "Edit Shop / Restaurant" : "Add Shop / Restaurant"}</h2>
            <label>Shop / restaurant name<input required value={vendorName} onChange={(event) => setVendorName(event.target.value)} /></label>
            <label>Address<input value={vendorAddress} onChange={(event) => setVendorAddress(event.target.value)} /></label>
            <label>Image URL<input value={vendorImage} onChange={(event) => setVendorImage(event.target.value)} placeholder="https://..." /></label>
            <label>Or upload image<input type="file" accept="image/*" onChange={(event) => readImageFile(event.currentTarget.files?.[0], setVendorImage)} /></label>
            {vendorImage && <img className="service-image-preview" src={vendorImage} alt="Shop preview" />}
            {masterError && <p className="master-error" role="alert">{masterError}</p>}
            <button className="primary-button" type="submit">{editingVendorId ? "Save Changes" : "Add Shop"}</button>
          </form>
        </div>
      )}

      <main>
        {ordersScreen ? (
          <section className="orders-screen">
            <div className="orders-heading">
              <div><p className="eyebrow">ORDER MANAGEMENT</p><h1>Order details</h1></div>
              <div className="orders-heading-actions">
                <button className="secondary-button" type="button" onClick={() => setOrdersRefresh((current) => current + 1)} disabled={ordersLoading}>Refresh</button>
                <button className="primary-button" type="button" onClick={() => { setOrdersScreen(false); window.location.hash = "/admin-dashboard"; }}>← Dashboard</button>
              </div>
            </div>
            {ordersLoading && <p className="orders-state">Loading orders...</p>}
            {ordersError && <p className="orders-error" role="alert">{ordersError}</p>}
            {!ordersLoading && !ordersError && !ordersList.length && <div className="orders-empty"><b>No orders yet</b><p>Customer orders will appear here after checkout.</p></div>}
            <div className="orders-list">
              {ordersList.map((order) => (
                <article className="order-card" key={order.id}>
                  <div className="order-card-heading">
                    <div><p className="eyebrow">ORDER #{order.id}</p><h2>{formatOrderDate(order.created_at)}</h2></div>
                    <div className="order-card-heading-actions">
                      <span className={`order-status order-status-${order.status.toLowerCase()}`}>{order.status}</span>
                      <a className="order-whatsapp-button" href={orderWhatsAppUrl(order)} target="_blank" rel="noopener noreferrer" aria-label={`Send order ${order.id} details on WhatsApp`}>Send details on WhatsApp</a>
                    </div>
                  </div>
                  <div className="order-customer-grid">
                    <p><b>Customer</b><span>{order.customer_name}</span></p>
                    <p><b>Phone</b><a href={`tel:${order.phone}`}>{order.phone}</a></p>
                    <p><b>Address</b><span>{order.address}</span></p>
                    {order.location && <p><b>Delivery location</b><a href={`https://www.google.com/maps?q=${order.location.latitude},${order.location.longitude}`} target="_blank" rel="noreferrer">View map ({order.location.latitude.toFixed(5)}, {order.location.longitude.toFixed(5)})</a></p>}
                  </div>
                  <div className="order-items">
                    <h3>Items</h3>
                    {order.items.map((item, index) => (
                      <div className="order-item" key={`${order.id}-${index}`}>
                        <div>
                          <b>{item.name}</b>
                          <span>{item.customRequest === "pickup-drop" ? item.serviceName : `${item.vendorName} · ${item.serviceName}`}</span>
                          {item.quantityInfo && <span>{item.quantityInfo}</span>}
                          {item.shopDetails && <span>Shop details: {item.shopDetails}</span>}
                          {item.pickupDetails && <span>Pickup: {item.pickupDetails}</span>}
                          {item.pickupLocation && <a href={`https://www.google.com/maps?q=${item.pickupLocation.latitude},${item.pickupLocation.longitude}`} target="_blank" rel="noreferrer">View pickup location</a>}
                          {item.dropDetails && <span>Drop: {item.dropDetails}</span>}
                          {item.dropLocation && <a href={`https://www.google.com/maps?q=${item.dropLocation.latitude},${item.dropLocation.longitude}`} target="_blank" rel="noreferrer">View drop location</a>}
                        </div>
                        <span>{item.customRequest ? "Price to be confirmed" : `${item.quantity} × ${formatCurrency(item.price)}`}</span>
                      </div>
                    ))}
                  </div>
                  {order.special_instructions && <p className="order-instructions"><b>Special instructions:</b> {order.special_instructions}</p>}
                  <div className="order-total"><span>Total</span><strong>{formatCurrency(order.total)}</strong></div>
                </article>
              ))}
            </div>
          </section>
        ) : adminDashboard ? (
          <section className="admin-dashboard">
            <div className="dashboard-heading">
              <div><p className="eyebrow">{isAdmin ? "ADMIN CONTROL" : "STOCK MANAGEMENT"}</p><h1>{isAdmin ? "Masters Dashboard" : "Stock Manager"}</h1></div>
              <div className="dashboard-account">
                <span>{authUser?.username} · {isAdmin ? "Admin" : "Stock Manager"}</span>
                {isAdmin && <button className="dashboard-orders-button" type="button" onClick={openOrders}>Orders</button>}
                <button type="button" onClick={logout}>Log out</button>
              </div>
            </div>
            {isAdmin && <div className="dashboard-stats" aria-live="polite">
              <article><b>{dashboardStats ? dashboardStats.services : dashboardStatsLoading ? "…" : "—"}</b><span>Services</span></article>
              <article>
                <label className="dashboard-stat-selector">Service
                  <select aria-label="Service for shop count" value={dashboardShopService} disabled={servicesLoading || !managedServices.length} onChange={(event) => {
                    setDashboardShopService(event.target.value);
                    setDashboardShops([]);
                    setDashboardShopId(null);
                    setDashboardItems([]);
                  }}>
                    {managedServices.map((service) => <option key={service.id} value={service.name}>{service.name}</option>)}
                  </select>
                </label>
                <b>{dashboardShopsLoading ? "…" : dashboardShops.length}</b>
                <span>Shops in selected service</span>
              </article>
              <article>
                <label className="dashboard-stat-selector">Shop / Store
                  <select aria-label="Shop for item count" value={dashboardShopId ?? ""} disabled={dashboardShopsLoading || !dashboardShops.length} onChange={(event) => setDashboardShopId(event.target.value ? Number(event.target.value) : null)}>
                    {dashboardShopsLoading
                      ? <option value="">Loading shops...</option>
                      : dashboardShops.length
                        ? dashboardShops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)
                        : <option value="">No shops available</option>}
                  </select>
                </label>
                <b>{dashboardItemsLoading ? "…" : dashboardItems.length}</b>
                <span>Items in selected shop</span>
              </article>
            </div>}
            {masterError && <p className="master-error" role="alert">{masterError}</p>}

            {isAdmin && (
              <details className="master-section" id="admin-master">
                <summary className="master-summary"><span><small>MASTER 01</small><b>Admin Master</b></span><i aria-hidden="true">⌄</i></summary>
                <p className="master-description">Manage Admin accounts with full application control.</p>
                <button type="button" className="primary-button" onClick={() => openAddUser("admin")}>+ Add Admin</button>
                <div className="user-list">
                  {managedUsers.filter((user) => user.role === "admin").map((user) => (
                    <article className="user-row" key={user.id}>
                      <div><b>{user.username}</b><small>Admin · {user.active ? "Active" : "Inactive"}</small></div>
                      <div className="user-row-actions">
                        <div className="user-status-actions" role="group" aria-label={`${user.username} account status`}>
                          <button type="button" className={user.active ? "user-status-button is-active" : "user-status-button"} aria-pressed={user.active} disabled={user.active || userStatusUpdatingIds.includes(user.id)} onClick={() => updateManagedUserStatus(user, true)}>Active</button>
                          <button type="button" className={!user.active ? "user-status-button is-inactive" : "user-status-button"} aria-pressed={!user.active} disabled={!user.active || userStatusUpdatingIds.includes(user.id) || !canDeactivateManagedUser(user)} onClick={() => updateManagedUserStatus(user, false)}>Inactive</button>
                        </div>
                        <ActionIconButton action="edit" label={`Edit ${user.username} account`} onClick={() => editManagedUser(user)} />
                        <ActionIconButton action="delete" label={`Delete ${user.username} account`} onClick={() => deleteManagedUser(user)} />
                      </div>
                    </article>
                  ))}
                  {!managedUsers.some((user) => user.role === "admin") && <p className="master-empty">No Admin accounts found.</p>}
                </div>
              </details>
            )}

            {isAdmin && <details className="master-section" id="stock-manager-master">
              <summary className="master-summary"><span><small>MASTER 02</small><b>Stock Manager Master</b></span><i aria-hidden="true">⌄</i></summary>
              <p className="master-description">Create Stock Manager accounts with access limited to the Items / Products Master.</p>
              <button type="button" className="primary-button" onClick={() => openAddUser("stock_manager")}>+ Add Stock Manager</button>
              <div className="user-list">
                {managedUsers.filter((user) => user.role === "stock_manager").map((user) => (
                  <article className="user-row" key={user.id}>
                    <div><b>{user.username}</b><small>Stock Manager · {user.active ? "Active" : "Inactive"}</small></div>
                    <div className="user-row-actions">
                      <div className="user-status-actions" role="group" aria-label={`${user.username} account status`}>
                        <button type="button" className={user.active ? "user-status-button is-active" : "user-status-button"} aria-pressed={user.active} disabled={user.active || userStatusUpdatingIds.includes(user.id)} onClick={() => updateManagedUserStatus(user, true)}>Active</button>
                        <button type="button" className={!user.active ? "user-status-button is-inactive" : "user-status-button"} aria-pressed={!user.active} disabled={!user.active || userStatusUpdatingIds.includes(user.id) || !canDeactivateManagedUser(user)} onClick={() => updateManagedUserStatus(user, false)}>Inactive</button>
                      </div>
                      <ActionIconButton action="edit" label={`Edit ${user.username} account`} onClick={() => editManagedUser(user)} />
                      <ActionIconButton action="delete" label={`Delete ${user.username} account`} onClick={() => deleteManagedUser(user)} />
                    </div>
                  </article>
                ))}
                {!managedUsers.some((user) => user.role === "stock_manager") && <p className="master-empty">No Stock Manager accounts found.</p>}
              </div>
            </details>}

            {isAdmin && <details className="master-section" id="services-master">
              <summary className="master-summary"><span><small>MASTER 03</small><b>Service Master</b></span><i aria-hidden="true">⌄</i></summary>
              <div className="dashboard-actions">
                <p className="master-description">Add services and control which ones are accepting orders.</p>
                {canCreateService() && <button type="button" className="primary-button" onClick={openAddService}>+ Add Service</button>}
              </div>
              <div className="dashboard-services">
                {servicesLoading && <p className="master-empty">Loading services from the database...</p>}
                {managedServices.filter((service) => service.id !== undefined && canManageService(service.id)).map((service) => (
                  <article key={service.name}>
                    {service.image && <img className="managed-service-logo" src={service.image} alt="" />}
                    <div><b>{service.name}</b><small>{serviceStatus[service.name] ? "Accepting orders" : "Service paused"}</small></div>
                    <button
                      className={serviceStatus[service.name] ? "status-toggle active" : "status-toggle"}
                      type="button"
                      aria-pressed={serviceStatus[service.name]}
                      onClick={() => toggleServiceStatus(service)}
                    >
                      {serviceStatus[service.name] ? "Active" : "Paused"}
                    </button>
                    <div className="service-actions">
                      <ActionIconButton action="edit" label={`Edit ${service.name} service`} onClick={() => openEditService(service.name, service.image)} />
                      <ActionIconButton action="delete" label={`Delete ${service.name} service`} onClick={() => deleteService(service.name)} />
                    </div>
                  </article>
                ))}
                {!servicesLoading && !managedServices.some((service) => service.id !== undefined && canManageService(service.id)) && <p className="master-empty">No services are assigned to this account.</p>}
              </div>
            </details>}

            {isAdmin && <details className="master-section" id="shops-master">
              <summary className="master-summary"><span><small>MASTER 04</small><b>Shops / Restaurants / Stores Master</b></span><i aria-hidden="true">⌄</i></summary>
              <div className="dashboard-actions">
                <p className="master-description">Choose a service to add or manage its shops, restaurants, and stores.</p>
                <div className="master-toolbar">
                  <label>Service
                    <select value={shopMasterService || managedServices[0]?.name || ""} onChange={(event) => { setShopMasterService(event.target.value); setMasterError(""); }}>
                      {managedServices.map((service) => <option key={service.name} value={service.name}>{service.name}</option>)}
                    </select>
                  </label>
                  {canCreateStore(managedServices.find((service) => service.name === shopMasterService)?.id ?? -1) && <button type="button" className="primary-button" disabled={!shopMasterService} onClick={() => openVendorManager(shopMasterService)}>+ Add Shop / Restaurant</button>}
                </div>
              </div>
              <div className="master-card-grid">
                {vendorsLoadingByService[shopMasterService] && <p className="master-empty">Loading shops from the database...</p>}
                {(vendorsByService[shopMasterService] || []).filter((vendor) => canManageStore(managedServices.find((service) => service.name === shopMasterService)?.id ?? -1, vendor.id)).map((vendor) => (
                  <article className="master-card" key={vendor.id}>
                    {vendor.image ? <img src={vendor.image} alt={vendor.name} /> : <div className="master-image-placeholder">Shop</div>}
                    <div className="master-card-content"><b>{vendor.name}</b><small>{vendor.address || "Address not added"}</small></div>
                    <div className="master-card-actions">
                      {canManageStore(managedServices.find((service) => service.name === shopMasterService)?.id ?? -1, vendor.id) && <ActionIconButton action="edit" label={`Edit ${vendor.name}`} onClick={() => editVendor(vendor, shopMasterService)} />}
                      {canManageStore(managedServices.find((service) => service.name === shopMasterService)?.id ?? -1, vendor.id) && <ActionIconButton action="delete" label={`Delete ${vendor.name}`} onClick={() => deleteVendor(vendor.id, shopMasterService)} />}
                    </div>
                  </article>
                ))}
                {shopMasterService && !vendorsLoadingByService[shopMasterService] && !(vendorsByService[shopMasterService] || []).some((vendor) => canManageStore(managedServices.find((service) => service.name === shopMasterService)?.id ?? -1, vendor.id)) && <p className="master-empty">No stores are assigned to this account in this service.</p>}
              </div>
            </details>}

            <details className="master-section" id="items-master">
              <summary className="master-summary"><span><small>MASTER {isAdmin ? "05" : "01"}</small><b>Items / Products Master</b></span><i aria-hidden="true">⌄</i></summary>
              <div className="dashboard-actions">
                <p className="master-description">Select a service and shop to add or manage its products.</p>
                <div className="master-toolbar">
                  <label>Service
                    <select value={itemsMasterService || managedServices[0]?.name || ""} onChange={(event) => {
                      setItemsMasterService(event.target.value);
                      setItemsMasterVendorId(null);
                      setItemsLoading(false);
                      setActiveVendorId(null);
                      setEditingMenuItemId(null);
                      setMenuItemName("");
                      setMenuItemPrice("");
                      setMenuItemQuantityInfo("");
                      setMenuItemImage("");
                      setItemFormOpen(false);
                      setMasterError("");
                    }}>
                      {managedServices.map((service) => <option key={service.name} value={service.name}>{service.name}</option>)}
                    </select>
                  </label>
                  <label>Shop / Restaurant
                    <select value={itemsMasterVendorId ?? ""} onChange={(event) => selectItemsMasterVendor(event.target.value ? Number(event.target.value) : null)}>
                      <option value="">Select a shop</option>
                      {(vendorsByService[itemsMasterService] || []).map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
                    </select>
                  </label>
                  <label>Category
                    <select value={itemsMasterCategory} onChange={(event) => setItemsMasterCategory(event.target.value as ItemCategory | "All")}>
                      <option value="All">All categories</option>
                      {ITEM_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                  </label>
                </div>
              </div>
              {itemsMasterVendorId !== null ? (
                <>
                  <div className="item-master-toolbar">
                    <p className="master-description">{editingMenuItemId ? "Update this product's details." : "Manage products for the selected shop."}</p>
                    {!itemFormOpen && itemsMasterServiceId !== undefined && canCreateItem(itemsMasterServiceId, itemsMasterVendorId) && <button type="button" className="primary-button" onClick={() => {
                      setEditingMenuItemId(null);
                      setMenuItemName("");
                      setMenuItemPrice("");
                      setMenuItemQuantityInfo("");
                      setMenuItemImage("");
                      setMenuItemCategory(itemsMasterCategory === "All" ? "Food" : itemsMasterCategory);
                      setItemFormOpen(true);
                    }}>+ Add Item</button>}
                  </div>
                  <div className="master-card-grid item-master-grid">
                    {itemsLoading && <p className="master-empty">Loading items from the database...</p>}
                    {filteredShopItems.map((item) => (
                      <article className="master-card" key={item.id}>
                        {item.image ? <img src={item.image} alt={item.name} /> : <div className="master-image-placeholder">Item</div>}
                        <div className="master-card-content"><b>{item.name}</b><small><span className="currency-amount">{formatCurrency(item.price)}</span>{item.quantityInfo ? ` · ${item.quantityInfo}` : ""}</small></div>
                        <div className="master-card-actions">
                          {itemsMasterServiceId !== undefined && canManageItem(itemsMasterServiceId, itemsMasterVendorId, item.id) && <>
                            <div className="item-stock-actions" role="group" aria-label={`${item.name} availability`}>
                              <button type="button" className={item.inStock ? "item-stock-button is-in-stock" : "item-stock-button"} aria-pressed={item.inStock} disabled={item.inStock || updatingMenuItemIds.includes(item.id)} onClick={() => updateMenuItemAvailability(item, true)}>In stock</button>
                              <button type="button" className={!item.inStock ? "item-stock-button is-out-of-stock" : "item-stock-button"} aria-pressed={!item.inStock} disabled={!item.inStock || updatingMenuItemIds.includes(item.id)} onClick={() => updateMenuItemAvailability(item, false)}>Out of stock</button>
                            </div>
                            <ActionIconButton action="edit" label={`Edit ${item.name}`} onClick={() => editMenuItem(item)} />
                            <ActionIconButton action="delete" label={`Delete ${item.name}`} onClick={() => deleteMenuItem(item.id)} />
                          </>}
                        </div>
                      </article>
                    ))}
                    {!itemsLoading && !filteredShopItems.length && <p className="master-empty">{selectedShopItems.length ? "No items in this category are assigned to this account." : "No items for this shop yet."}</p>}
                  </div>
                  {itemFormOpen && <div className="login-overlay item-form-overlay" onClick={closeItemForm}>
                    <form className="login-panel item-form-dialog" role="dialog" aria-modal="true" aria-labelledby="item-form-title" onSubmit={saveMenuItem} onClick={(event) => event.stopPropagation()}>
                      <button className="login-close" type="button" aria-label="Close item form" onClick={closeItemForm}>×</button>
                      <p className="eyebrow">ITEMS / PRODUCTS MASTER</p>
                      <h2 id="item-form-title">{editingMenuItemId ? "Edit Item" : "Add Item"}</h2>
                      <label>Item name<input required value={menuItemName} onChange={(event) => setMenuItemName(event.target.value)} /></label>
                      <label><span>Price (<span className="currency-amount">₹</span>)</span><input type="number" min="0" step="0.01" value={menuItemPrice} onChange={(event) => setMenuItemPrice(event.target.value)} /></label>
                      <label>Category<select value={menuItemCategory} onChange={(event) => setMenuItemCategory(event.target.value as ItemCategory)}>{ITEM_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
                      <label>Quantity info<input required value={menuItemQuantityInfo} onChange={(event) => setMenuItemQuantityInfo(event.target.value)} placeholder="e.g., serves 1 person, 500 ml, 1 kg" /></label>
                      <label>Image URL<input value={menuItemImage} onChange={(event) => setMenuItemImage(event.target.value)} placeholder="https://..." /></label>
                      <label>Or upload item image<input type="file" accept="image/*" onChange={(event) => readImageFile(event.currentTarget.files?.[0], setMenuItemImage)} /></label>
                      {menuItemImage && <img className="service-image-preview" src={menuItemImage} alt="Item preview" />}
                      <div className="item-form-actions">
                        <button type="submit" className="primary-button">{editingMenuItemId ? "Save Item" : "Add Item"}</button>
                        <button type="button" className="secondary-button" onClick={closeItemForm}>Cancel</button>
                      </div>
                    </form>
                  </div>}
                </>
              ) : (vendorsByService[itemsMasterService] || []).length === 0 ? (
                <div className="item-master-empty">
                  <p>No shops are set up for this service yet. Add a shop before creating its items.</p>
                  {isAdmin
                    ? <button type="button" className="secondary-button" onClick={() => {
                        const shopsMaster = document.getElementById("shops-master") as HTMLDetailsElement | null;
                        if (shopsMaster) {
                          shopsMaster.open = true;
                          shopsMaster.scrollIntoView({ behavior: "smooth", block: "center" });
                        }
                      }}>Go to Shops Master</button>
                    : <p>Ask an Admin to add a shop for this service.</p>}
                </div>
              ) : (
                <p className="item-master-empty">Select a shop above to add or manage its items.</p>
              )}
            </details>
          </section>
        ) : jobsScreen ? (
          <section className="public-service-screen standalone-services jobs-screen">
            <p className="eyebrow">CAREERS</p>
            <h1>Jobs at Ring4Delivery</h1>
            <p>Interested in working with us or joining local delivery in Jangaon? Contact our team to ask about current opportunities.</p>
            <a className="primary-button" href="mailto:chennojuudaykumar11@gmail.com?subject=Jobs%20at%20Ring4Delivery">Contact us about jobs →</a>
          </section>
        ) : aboutScreen ? (
          <AboutScreen onStartOrder={openServices} />
        ) : contactScreen ? (
          <section className="contact section contact-screen" id="contact">
            <div>
              <p className="eyebrow">CONTACT US</p>
              <h2>Let’s talk.</h2>
              <p>Questions, feedback or partnership ideas? We’d love to hear from you.</p>
              <div className="contact-details">
                <a href="mailto:chennojuudaykumar11@gmail.com">chennojuudaykumar11@gmail.com</a>
                <a href="tel:+916281407746">6281407746</a>
                <address>Ambedkar Nagar, Jangaon District Town - 506167, Telangana</address>
              </div>
            </div>
            <form onSubmit={submitContact}>
              <label>Name<input name="name" required placeholder="Your name" /></label>
              <label>Email<input name="email" type="email" required placeholder="you@example.com" /></label>
              <label>Message<textarea name="message" required placeholder="How can we help?" /></label>
              <button className="primary-button" type="submit">Send message →</button>
              {submitted && <p className="success">Thanks! We’ll get back to you soon.</p>}
            </form>
          </section>
        ) : servicesScreen ? (
          publicSelectedService && isPickupDropService(publicSelectedService) ? (
            <section className="public-service-screen standalone-services">
              <button className="back-button" type="button" onClick={() => setPublicSelectedService("")}>← Back to services</button>
              <p className="eyebrow">PICKUP &amp; DROP SERVICE</p>
              <h1>{publicSelectedService}</h1>
              <form className="pickup-drop-form" onSubmit={addPickupDropRequestToCart}>
                <h2>Pickup and drop details</h2>
                <p className="pickup-drop-description">Both pickup and drop details and GPS locations are required before adding to cart.</p>
                <div className="pickup-drop-points">
                  <section className="pickup-drop-point" aria-labelledby="pickup-details-title">
                    <h3 id="pickup-details-title">Pickup</h3>
                    <label>Enter pickup details <span className="required-indicator" aria-hidden="true">*</span>
                      <textarea required aria-required="true" value={pickupDetails} onChange={(event) => { setPickupDetails(event.target.value); setPickupDropError(""); }} placeholder="Pickup address, name, or instructions" />
                    </label>
                    <button className="secondary-button" type="button" onClick={capturePickupLocation} disabled={pickupLocationLoading}>
                      {pickupLocationLoading ? "Capturing pickup location..." : pickupLocation ? "Refresh pickup location" : "Capture pickup location *"}
                    </button>
                    {pickupLocation && <p className="pickup-drop-location-success" role="status">Pickup location captured ({pickupLocation.latitude.toFixed(5)}, {pickupLocation.longitude.toFixed(5)}).</p>}
                    {pickupLocationError && <p className="pickup-drop-location-error" role="alert">{pickupLocationError}</p>}
                  </section>
                  <section className="pickup-drop-point" aria-labelledby="drop-details-title">
                    <h3 id="drop-details-title">Drop</h3>
                    <label>Enter drop details <span className="required-indicator" aria-hidden="true">*</span>
                      <textarea required aria-required="true" value={dropDetails} onChange={(event) => { setDropDetails(event.target.value); setPickupDropError(""); }} placeholder="Drop address, recipient, or instructions" />
                    </label>
                    <button className="secondary-button" type="button" onClick={captureDropLocation} disabled={dropLocationLoading}>
                      {dropLocationLoading ? "Capturing drop location..." : dropLocation ? "Refresh drop location" : "Capture drop location *"}
                    </button>
                    {dropLocation && <p className="pickup-drop-location-success" role="status">Drop location captured ({dropLocation.latitude.toFixed(5)}, {dropLocation.longitude.toFixed(5)}).</p>}
                    {dropLocationError && <p className="pickup-drop-location-error" role="alert">{dropLocationError}</p>}
                  </section>
                </div>
                {pickupDropError && <p className="pickup-drop-location-error" role="alert">{pickupDropError}</p>}
                <button
                  className="primary-button pickup-drop-submit"
                  type="submit"
                  disabled={!pickupDetails.trim() || !dropDetails.trim() || !pickupLocation || !dropLocation || pickupLocationLoading || dropLocationLoading}
                >Add to cart</button>
              </form>
            </section>
          ) : publicSelectedVendor !== null ? (
            (() => {
              const vendor = (vendorsByService[publicSelectedService] || []).find((item) => item.id === publicSelectedVendor);
              if (!vendor) return null;
              return (
                <section className="public-shop-screen standalone-services">
                  <button className="back-button" type="button" onClick={() => { setPublicSelectedVendor(null); setActiveVendorId(null); setCartNotice(""); }}>← Back to shops</button>
                  <p className="eyebrow">{publicSelectedService}</p>
                  <h1>{vendor.name}</h1>
                  <p>{vendor.address || "Address not added"}</p>
                  <h2>Available Items</h2>
                  <div className="public-items">
                    {vendor.items.map((item) => {
                      const quantity = menuItemQuantities[item.id] || 1;
                      return (
                        <article key={item.id} className={!item.inStock ? "is-out-of-stock" : undefined} aria-disabled={!item.inStock}>
                          {item.image && <img src={item.image} alt={item.name} />}
                          <div className="public-item-info"><b>{item.name}</b><small><span className="currency-amount">{formatCurrency(item.price)}</span>{item.quantityInfo ? ` · ${item.quantityInfo}` : ""}{!item.inStock && <span className="out-of-stock-label">Out of stock</span>}</small></div>
                          <div className="public-item-actions">
                            <div className="quantity-control" aria-label={`Quantity for ${item.name}`}>
                              <button type="button" aria-label={`Decrease ${item.name} quantity`} disabled={!item.inStock || quantity <= 1} onClick={() => updateMenuItemQuantity(item.id, quantity - 1)}>−</button>
                              <span aria-live="polite">{quantity}</span>
                              <button type="button" aria-label={`Increase ${item.name} quantity`} disabled={!item.inStock} onClick={() => updateMenuItemQuantity(item.id, quantity + 1)}>+</button>
                            </div>
                            <button type="button" className="add-to-cart-button" disabled={!item.inStock} onClick={() => addMenuItemToCart(item, vendor, publicSelectedService)}>{item.inStock ? "Add to cart" : "Out of stock"}</button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  {cartNotice && <p className="cart-notice" role="status">{cartNotice}</p>}
                </section>
              );
            })()
          ) : publicSelectedService ? (
            <section className="public-service-screen standalone-services">
              <button className="back-button" type="button" onClick={() => setPublicSelectedService("")}>← Back to services</button>
              <p className="eyebrow">CHOOSE A SHOP / RESTAURANT</p>
              <h1>{publicSelectedService}</h1>
              {selectedItemRequestCategory && <form className="item-request-form" onSubmit={addItemRequestToCart}>
                <h2>Enter Required {ITEM_REQUEST_LABELS[selectedItemRequestCategory].title}</h2>
                <p className="medicine-request-description">List the items and quantities you need. The shop will confirm availability and price.</p>
                <label htmlFor="service-item-request">{ITEM_REQUEST_LABELS[selectedItemRequestCategory].fieldLabel}</label>
                <textarea
                  id="service-item-request"
                  required
                  rows={5}
                  value={itemRequestDetails}
                  onChange={(event) => { setItemRequestDetails(event.target.value); setItemRequestError(""); }}
                  placeholder={ITEM_REQUEST_LABELS[selectedItemRequestCategory].placeholder}
                />
                {itemRequestError && <p className="medicine-request-error" role="alert">{itemRequestError}</p>}
                <div className="medicine-request-actions">
                  <button type="submit" className="primary-button">Add to cart</button>
                </div>
              </form>}
              {isMedicineService(publicSelectedService) && <form className="medicine-request-form" onSubmit={addMedicineRequestToCart}>
                <h2>Enter Required Medicines Details</h2>
                <p className="medicine-request-description">Include the medicine name, dosage, shop or brand name, and quantity. The pharmacy will confirm availability and price.</p>
                <label>Enter Required Medicines Details
                  <textarea required rows={5} value={medicineDetails} onChange={(event) => { setMedicineDetails(event.target.value); setMedicineRequestError(""); }} placeholder={"Medicine name:\nDosage / strength:\nShop or brand name:\nQuantity:"} />
                </label>
                <div className="prescription-upload">
                  <div>
                    <b>Upload prescription / receipt</b>
                    <small>Optional · JPG, PNG, WEBP or PDF (up to 1.5 MB)</small>
                  </div>
                  <button type="button" className="prescription-upload-button" onClick={() => document.getElementById("prescription-file-input")?.click()}>
                    {prescriptionAttachment ? "Change file" : "Choose file"}
                  </button>
                  <input id="prescription-file-input" className="prescription-file-input" type="file" hidden tabIndex={-1} accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" onChange={attachPrescription} />
                  {prescriptionAttachment && (
                    <div className="prescription-upload-file">
                      <span title={prescriptionAttachment.name}>{prescriptionAttachment.name}</span>
                      <button type="button" onClick={() => setPrescriptionAttachment(null)}>Remove</button>
                    </div>
                  )}
                  {prescriptionAttachmentError && <p className="medicine-request-error" role="alert">{prescriptionAttachmentError}</p>}
                </div>
                {medicineRequestError && <p className="medicine-request-error" role="alert">{medicineRequestError}</p>}
                <div className="medicine-request-actions">
                  <button type="submit" className="primary-button">Add to cart</button>
                </div>
              </form>}
              <div className="public-vendor-grid">
                {(vendorsByService[publicSelectedService] || []).map((vendor) => (
                  <article key={vendor.id}>
                    <button type="button" className="public-vendor-open" onClick={() => { setPublicSelectedVendor(vendor.id); setCartNotice(""); selectVendor(vendor.id, publicSelectedService); }}>
                      {vendor.image && <img src={vendor.image} alt="" />}
                      <b>{vendor.name}</b><small>{vendor.address || "Address not added"}</small><span className="start-order-label">Start Order →</span>
                    </button>
                  </article>
                ))}
              </div>
            </section>
          ) : (
            <section className="choose-services section standalone-services">
              <div className="choose-heading">
                <p className="eyebrow">OUR SERVICES</p>
                <h2>Choose Services</h2>
              </div>
              <div className="choose-service-grid">
                {managedServices.map((service) => (
                  <button className="choose-service-card" type="button" key={service.name} onClick={() => selectPublicService(service.name)}>
                    <img src={service.image} alt={service.name} />
                    <b>{service.name}</b>
                    <span>Choose service &amp; start order →</span>
                  </button>
                ))}
                {servicesLoading && <p className="master-empty">Loading services from the database...</p>}
                {!servicesLoading && !managedServices.length && <p className="master-empty">No services are available right now.</p>}
              </div>
            </section>
          )
        ) : (
          <>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="hero-welcome">Welcome to Ring4Delivery</p>
            <p className="hero-intro">Jangaon Daily Essentials <span>Local Delivery Services</span></p>
            <h1>Fresh essentials at your <em>doorstep.</em></h1>
            <p className="hero-text">Food, milk, fruits, vegetables, meat and medicines delivered across Jangaon city and nearby villages.</p>
            <div className="hero-actions">
              <a className="primary-button" href="#/services" onClick={openServices}>Order now <span>→</span></a>
            </div>
            <div className="trust">
              <div className="avatars"><span>👩🏽</span><span>👨🏻</span><span>👩🏼</span></div>
              <div><b>Local & trusted</b><small>Serving Jangaon families</small></div>
            </div>
          </div>
          <div className="hero-visual">
            <img className="hero-full-image" src="/assets/delivery-rider.webp" alt="Delivery rider on a scooter carrying a package" />
          </div>
        </section>

        <section className="service-area" aria-labelledby="delivery-area-heading">
          <div className="service-area-image">
            <img src="/assets/jangaon-delivery.jpg" alt="Jangaon railway station sign" loading="lazy" />
            <span className="service-area-tag">JANGAON · TELANGANA</span>
            <div className="service-area-image-caption">
              <strong>Local roots. Doorstep care.</strong>
              <span>Delivery made for our community</span>
            </div>
          </div>
          <div className="service-area-content">
            <p className="eyebrow">YOUR NEIGHBORHOOD DELIVERY</p>
            <h2 id="delivery-area-heading">Serving <span>Jangaon town</span> and nearby villages</h2>
            <p>Doorstep delivery is available across all areas of Jangaon town and surrounding villages.</p>
            <div className="delivery-hours">
              <span>OPEN EVERY DAY</span>
              <strong>6:00 AM – 10:00 PM</strong>
              <small>Monday to Sunday</small>
            </div>
            <div className="delivery-villages">
              <b>Nearby villages</b>
              <ul>
                <li>Bachannapet</li>
                <li>Cherial</li>
                <li>Palakurthy</li>
                <li>Station Ghanpur</li>
                <li>Devaruppala</li>
                <li>Lingala Ghanpur</li>
                <li>Narmetta</li>
                <li>Zaffergadh</li>
                <li>Kodakandla</li>
                <li>Raghunathpalli</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="categories section" id="categories">
          <div className="section-heading">
            <div><p className="eyebrow">EXPLORE</p><h2>What are you looking for?</h2></div>
            <a href="#products">View all →</a>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <button className="category-card" key={category.name}>
                <span className="category-icon">{category.icon}</span>
                <b>{category.name}</b>
                <small>{category.note}</small>
              </button>
            ))}
          </div>
        </section>

        <section
          className="delivery-slider section"
          id="products"
          onMouseEnter={() => setDeliverySliderHovered(true)}
          onMouseLeave={() => setDeliverySliderHovered(false)}
          onFocusCapture={() => setDeliverySliderFocused(true)}
          onBlurCapture={() => setDeliverySliderFocused(false)}
        >
          <div className="section-heading">
            <div><p className="eyebrow">DELIVERY CATEGORIES</p><h2>Fresh picks for every day</h2></div>
            <div className="delivery-slider-controls">
              <button type="button" className="delivery-slider-arrow" aria-label="Show previous categories" onClick={() => scrollDeliverySlider("previous")}>←</button>
              <button type="button" className="delivery-slider-arrow" aria-label="Show next categories" onClick={() => scrollDeliverySlider("next")}>→</button>
            </div>
          </div>
          <div className="delivery-slider-track" ref={deliverySliderRef} aria-label="Delivery categories">
            {deliveryServices.map((service) => (
              <article className="delivery-slide" key={service.name}>
                <img src={service.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                <span className="delivery-slide-icon" aria-hidden="true">{service.icon}</span>
                <div className="delivery-slide-caption">
                  <small>RING4DELIVERY · JANGAON</small>
                  <h3>{service.name}</h3>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="about section" id="about">
          <div className="about-product-grid">
            {aboutProducts.map((service) => (
              <figure key={service.name}>
                <img src={service.image} alt="" loading="lazy" />
                <figcaption>{service.name === "Food" ? "Fresh Food" : service.name === "Milk" ? "Milk & Dairy" : service.name}</figcaption>
              </figure>
            ))}
          </div>
          <div>
            <p className="eyebrow">ABOUT RING4DELIVERY</p>
            <h2>Jangaon’s everyday delivery partner.</h2>
            <p>Built for Jangaon district, we connect households in the city and surrounding villages to trusted local suppliers for fresh food, milk, fruits, vegetables, meat, medicines and birthday cakes.</p>
            <p>We bring fresh, quality-checked food and essentials to your home with hygienic handling and care. We focus on quality over quantity and reliable, on-time delivery.</p>
            <ul className="about-promises">
              <li>Fresh &amp; hygienic</li>
              <li>Quality comes first</li>
              <li>On-time delivery</li>
            </ul>
            <a className="primary-button" href="#/contact" onClick={() => { setServicesScreen(false); setJobsScreen(false); setAboutScreen(false); setContactScreen(true); }}>Get in touch</a>
          </div>
        </section>
          </>
        )}
      </main>

      <footer>
        <a className="brand" href="#/" onClick={() => setServicesScreen(false)}>
          <img className="brand-icon" src="/assets/delivery-rider.webp" alt="" />
          <span>Ring<span>4</span>Delivery</span>
        </a>
        <p>Daily essentials, delivered with care.</p>
        <SocialLinks className="footer-socials" />
        <small>© 2026 Ring4Delivery</small>
      </footer>
    </>
  );
}

export default App;

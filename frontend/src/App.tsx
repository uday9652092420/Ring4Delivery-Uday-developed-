import { FormEvent, useEffect, useState } from "react";

const API_BASE = "http://localhost:5000/api";

const categories = [
  { name: "Fresh Food", note: "Meals & staples", icon: "🍲" },
  { name: "Milk & Dairy", note: "Morning fresh", icon: "🥛" },
  { name: "Fruits", note: "Seasonal picks", icon: "🍓" },
  { name: "Vegetables", note: "Farm fresh daily", icon: "🥦" },
  { name: "Meat & Chicken", note: "Clean & fresh", icon: "🍗" },
  { name: "Medicines", note: "Essential care", icon: "💊" }
];

const products = [
  { name: "Fresh Country Chicken", size: "1 kg", price: 320, image: "https://images.unsplash.com/photo-1587593810167-a84920ea0781?auto=format&fit=crop&w=500&q=85" },
  { name: "Farm Fresh Milk", size: "1 litre", price: 68, image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=500&q=85" },
  { name: "Seasonal Fruit Box", size: "2 kg", price: 220, image: "https://images.unsplash.com/photo-1619566636858-adf3ef4640b1?auto=format&fit=crop&w=500&q=85" },
  { name: "Village Vegetable Basket", size: "3 kg", price: 180, image: "https://images.unsplash.com/photo-1540420828642-fca2c5c87c09?auto=format&fit=crop&w=500&q=85" }
];

const deliveryServices = [
  { name: "Food Delivery", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=85" },
  { name: "Medicines Delivery", image: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=85" },
  { name: "Milk Delivery", image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=600&q=85" },
  { name: "Fruits Delivery", image: "https://images.unsplash.com/photo-1619566636858-adf3ef4640b1?auto=format&fit=crop&w=600&q=85" },
  { name: "Veggies Delivery", image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=85" },
  { name: "Birthday Cakes Delivery", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=85" }
];

const initialManagedServices = [
  { name: "Food", image: "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=240&q=85" },
  { name: "Medicines", image: "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=240&q=85" },
  { name: "Milk", image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=240&q=85" },
  { name: "Fruits", image: "https://images.unsplash.com/photo-1619566636858-adf3ef4640b1?auto=format&fit=crop&w=240&q=85" },
  { name: "Vegetables", image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=240&q=85" },
  { name: "Birthday Cakes", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=240&q=85" }
];

type MenuItem = { id: number; name: string; price: string; stock: string };
type Vendor = { id: number; name: string; address: string; items: MenuItem[] };
type ManagedService = { id?: number; name: string; image: string; active?: boolean };

function App() {
  const [cartCount, setCartCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [servicesScreen, setServicesScreen] = useState(window.location.hash === "#/services");
  const [adminDashboard, setAdminDashboard] = useState(window.location.hash === "#/admin-dashboard");
  const [managedServices, setManagedServices] = useState<ManagedService[]>(initialManagedServices);
  const [serviceStatus, setServiceStatus] = useState<Record<string, boolean>>(
    Object.fromEntries(initialManagedServices.map((service) => [service.name, true]))
  );
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<string | null>(null);
  const [serviceName, setServiceName] = useState("");
  const [serviceImage, setServiceImage] = useState("");
  const [stockManagerOpen, setStockManagerOpen] = useState(false);
  const [stockManagers, setStockManagers] = useState<string[]>([]);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vendorService, setVendorService] = useState("");
  const [vendorsByService, setVendorsByService] = useState<Record<string, Vendor[]>>({});
  const [editingVendorId, setEditingVendorId] = useState<number | null>(null);
  const [vendorName, setVendorName] = useState("");
  const [vendorAddress, setVendorAddress] = useState("");
  const [activeVendorId, setActiveVendorId] = useState<number | null>(null);
  const [editingMenuItemId, setEditingMenuItemId] = useState<number | null>(null);
  const [menuItemName, setMenuItemName] = useState("");
  const [menuItemPrice, setMenuItemPrice] = useState("");
  const [menuItemStock, setMenuItemStock] = useState("");
  const [publicSelectedService, setPublicSelectedService] = useState("");
  const [publicSelectedVendor, setPublicSelectedVendor] = useState<number | null>(null);

  useEffect(() => {
    const syncScreen = () => {
      setServicesScreen(window.location.hash === "#/services");
      setAdminDashboard(window.location.hash === "#/admin-dashboard");
    };
    window.addEventListener("hashchange", syncScreen);
    return () => window.removeEventListener("hashchange", syncScreen);
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/services`)
      .then((response) => response.ok ? response.json() : [])
      .then((services: Array<{ id: number; name: string; image_url: string | null; active: boolean }>) => {
        if (services.length) {
          setManagedServices(services.map((service) => ({ id: service.id, name: service.name, image: service.image_url || "", active: service.active })));
          setServiceStatus(Object.fromEntries(services.map((service) => [service.name, service.active])));
        }
      })
      .catch(() => undefined);
  }, []);

  const selectPublicService = async (serviceName: string) => {
    setPublicSelectedService(serviceName);
    setPublicSelectedVendor(null);
    const service = managedServices.find((item) => item.name === serviceName);
    if (!service?.id) return;
    try {
      const response = await fetch(`${API_BASE}/services/${service.id}/vendors`);
      if (response.ok) {
        const vendors = await response.json();
        setVendorsByService((current) => ({ ...current, [serviceName]: vendors.map((vendor: { id: number; name: string; address: string; items?: MenuItem[] }) => ({ id: vendor.id, name: vendor.name, address: vendor.address || "", items: vendor.items || [] })) }));
      }
    } catch { /* keep local vendor state */ }
  };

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
        const response = await fetch(`${API_BASE}/services/${existing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, imageUrl: serviceImage, active: serviceStatus[editingService] !== false }) });
        if (!response.ok) return;
      }
      setManagedServices((current) => current.map((service) => service.name === editingService ? { ...service, name, image: serviceImage } : service));
      setServiceStatus((current) => {
        const updated = { ...current, [name]: current[editingService] ?? true };
        delete updated[editingService];
        return updated;
      });
    } else {
      const response = await fetch(`${API_BASE}/services`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, imageUrl: serviceImage, active: true }) });
      if (!response.ok) return;
      const created = await response.json();
      setManagedServices((current) => [...current, { id: created.id, name: created.name, image: created.image_url || "" }]);
      setServiceStatus((current) => ({ ...current, [name]: true }));
    }
    setServiceModalOpen(false);
  };

  const deleteService = async (name: string) => {
    if (!window.confirm(`Delete ${name} service?`)) return;
    const existing = managedServices.find((service) => service.name === name);
    if (existing?.id) {
      const response = await fetch(`${API_BASE}/services/${existing.id}`, { method: "DELETE" });
      if (!response.ok) return;
    }
    setManagedServices((current) => current.filter((service) => service.name !== name));
    setServiceStatus((current) => {
      const updated = { ...current };
      delete updated[name];
      return updated;
    });
  };

  const openVendorManager = async (service: string) => {
    setVendorService(service);
    setEditingVendorId(null);
    setVendorName("");
    setVendorAddress("");
    setActiveVendorId(null);
    setVendorModalOpen(true);
    const managed = managedServices.find((item) => item.name === service);
    if (!managed?.id) return;
    try {
      const response = await fetch(`${API_BASE}/services/${managed.id}/vendors`);
      if (response.ok) {
        const vendors = await response.json();
        setVendorsByService((current) => ({ ...current, [service]: vendors }));
      }
    } catch { /* keep local vendor state */ }
  };

  const saveVendor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = vendorName.trim();
    if (!name) return;
    const managed = managedServices.find((item) => item.name === vendorService);
    let apiVendor: Vendor | undefined;
    if (managed?.id) {
      const url = editingVendorId ? `${API_BASE}/services/vendors/${editingVendorId}` : `${API_BASE}/services/${managed.id}/vendors`;
      const response = await fetch(url, { method: editingVendorId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, address: vendorAddress }) });
      if (!response.ok) return;
      if (!editingVendorId) {
        const created = await response.json();
        apiVendor = { id: created.id, name: created.name, address: created.address || "", items: [] };
      }
    }
    setVendorsByService((current) => {
      const vendors = current[vendorService] || [];
      if (editingVendorId) {
        return { ...current, [vendorService]: vendors.map((vendor) => vendor.id === editingVendorId ? { ...vendor, name, address: vendorAddress } : vendor) };
      }
      return { ...current, [vendorService]: [...vendors, apiVendor || { id: Date.now(), name, address: vendorAddress, items: [] }] };
    });
    setEditingVendorId(null);
    setVendorName("");
    setVendorAddress("");
  };

  const editVendor = (vendor: Vendor) => {
    setEditingVendorId(vendor.id);
    setVendorName(vendor.name);
    setVendorAddress(vendor.address);
  };

  const deleteVendor = async (vendorId: number, serviceName = vendorService) => {
    if (!window.confirm("Delete this shop/restaurant?")) return;
    const response = await fetch(`${API_BASE}/services/vendors/${vendorId}`, { method: "DELETE" });
    if (!response.ok) return;
    setVendorsByService((current) => ({ ...current, [serviceName]: (current[serviceName] || []).filter((vendor) => vendor.id !== vendorId) }));
    if (activeVendorId === vendorId) setActiveVendorId(null);
  };

  const saveMenuItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = menuItemName.trim();
    if (!name || activeVendorId === null) return;
    const url = editingMenuItemId ? `${API_BASE}/services/items/${editingMenuItemId}` : `${API_BASE}/services/vendors/${activeVendorId}/items`;
    const response = await fetch(url, { method: editingMenuItemId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, price: menuItemPrice || 0, stock: menuItemStock || 0 }) });
    if (!response.ok) return;
    const saved = await response.json();
    setVendorsByService((current) => ({
      ...current,
      [vendorService]: (current[vendorService] || []).map((vendor) => {
        if (vendor.id !== activeVendorId) return vendor;
        if (editingMenuItemId) {
          return { ...vendor, items: vendor.items.map((item) => item.id === editingMenuItemId ? { id: saved.id, name: saved.name, price: String(saved.price), stock: String(saved.stock) } : item) };
        }
        return { ...vendor, items: [...vendor.items, { id: saved.id, name: saved.name, price: String(saved.price), stock: String(saved.stock) }] };
      })
    }));
    setEditingMenuItemId(null);
    setMenuItemName("");
    setMenuItemPrice("");
    setMenuItemStock("");
  };

  const editMenuItem = (item: MenuItem) => {
    setEditingMenuItemId(item.id);
    setMenuItemName(item.name);
    setMenuItemPrice(item.price);
    setMenuItemStock(item.stock);
  };

  const deleteMenuItem = async (itemId: number) => {
    if (activeVendorId === null) return;
    const response = await fetch(`${API_BASE}/services/items/${itemId}`, { method: "DELETE" });
    if (!response.ok) return;
    setVendorsByService((current) => ({
      ...current,
      [vendorService]: (current[vendorService] || []).map((vendor) =>
        vendor.id === activeVendorId ? { ...vendor, items: vendor.items.filter((item) => item.id !== itemId) } : vendor
      )
    }));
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
            ? { ...vendor, items: items.map((item: { id: number; name: string; price: string | number; stock: number }) => ({ id: item.id, name: item.name, price: String(item.price), stock: String(item.stock) })) }
            : vendor
        )
      }));
    } catch { /* keep local items */ }
  };

  const createStockManager = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("managerName") || "").trim();
    if (name) setStockManagers((current) => [...current, name]);
    setStockManagerOpen(false);
  };

  const submitLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") || "");
    const password = String(form.get("password") || "");
    if (username === "Uday" && password === "Uday123") {
      setLoggedIn(true);
      setLoginError("");
      setLoginOpen(false);
      setAdminDashboard(true);
      window.location.hash = "/admin-dashboard";
    } else {
      setLoginError("Invalid username or password.");
    }
  };

  return (
    <>
      <header className="header">
        <a className="brand" href="#home" aria-label="Ring4Delivery home">
          <span className="brand-mark">R4</span>
          <span>Ring<span>4</span>Delivery <small>Daily essential delivery service</small></span>
        </a>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">☰</button>
        <nav className={menuOpen ? "nav open" : "nav"}>
          <a href="#/" onClick={() => { setServicesScreen(false); setMenuOpen(false); }}>Home</a>
          <a href={loggedIn ? "#/admin-dashboard" : "#/services"} onClick={() => {
            setAdminDashboard(loggedIn);
            setServicesScreen(!loggedIn);
            setMenuOpen(false);
          }}>Services</a>
          <a href="#/" onClick={() => setMenuOpen(false)}>About us</a>
          <a href="#/" onClick={() => setMenuOpen(false)}>Contact us</a>
        </nav>
        <button className="login-icon" type="button" title="Admin / Stock Master Login" aria-label="Admin / Stock Master Login" onClick={() => setLoginOpen(true)}>👤</button>
        <button className="cart" aria-label={`${cartCount} items in cart`}>🛒 <b>{cartCount}</b></button>
      </header>

      {loginOpen && (
        <div className="login-overlay" onClick={() => setLoginOpen(false)}>
          {loggedIn ? (
            <div className="login-panel" onClick={(event) => event.stopPropagation()}>
              <button className="login-close" type="button" aria-label="Close login" onClick={() => setLoginOpen(false)}>×</button>
              <span className="login-avatar">✓</span>
              <p className="eyebrow">LOGIN SUCCESSFUL</p>
              <h2>Welcome, Uday</h2>
              <p>Admin / Stock Master access is active.</p>
              <button className="primary-button" type="button" onClick={() => setLoggedIn(false)}>Logout</button>
            </div>
          ) : (
          <form className="login-panel" onSubmit={submitLogin} onClick={(event) => event.stopPropagation()}>
            <button className="login-close" type="button" aria-label="Close login" onClick={() => setLoginOpen(false)}>×</button>
            <span className="login-avatar">👤</span>
            <p className="eyebrow">ADMIN PORTAL</p>
            <h2>Admin / Stock Master Login</h2>
            <label>Login as<select name="role" defaultValue="Admin"><option>Admin</option><option>Stock Master</option></select></label>
            <label>Username<input name="username" required placeholder="Enter username" /></label>
            <label>Password<input name="password" required type="password" placeholder="Enter password" /></label>
            {loginError && <p className="login-error">{loginError}</p>}
            <button className="primary-button" type="submit">Login →</button>
          </form>
          )}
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

      {stockManagerOpen && (
        <div className="login-overlay" onClick={() => setStockManagerOpen(false)}>
          <form className="login-panel" onSubmit={createStockManager} onClick={(event) => event.stopPropagation()}>
            <button className="login-close" type="button" aria-label="Close" onClick={() => setStockManagerOpen(false)}>×</button>
            <p className="eyebrow">STOCK MANAGEMENT</p>
            <h2>Create Stock Manager</h2>
            <label>Name<input name="managerName" required /></label>
            <label>Username<input name="managerUsername" required /></label>
            <label>Password<input name="managerPassword" required type="password" /></label>
            <button className="primary-button" type="submit">Create Stock Manager</button>
          </form>
        </div>
      )}

      {vendorModalOpen && (
        <div className="login-overlay vendor-overlay" onClick={() => setVendorModalOpen(false)}>
          <div className="vendor-panel" onClick={(event) => event.stopPropagation()}>
            <button className="login-close" type="button" aria-label="Close" onClick={() => setVendorModalOpen(false)}>×</button>
            <p className="eyebrow">SERVICE DIRECTORY</p>
            <h2>{vendorService}: Shops & Restaurants</h2>
            <form className="vendor-form" onSubmit={saveVendor}>
              <label>Shop / restaurant name<input required value={vendorName} onChange={(event) => setVendorName(event.target.value)} /></label>
              <label>Address<input value={vendorAddress} onChange={(event) => setVendorAddress(event.target.value)} /></label>
              <button className="primary-button" type="submit">{editingVendorId ? "Update" : "Add"} Shop / Restaurant</button>
            </form>
            <div className="vendor-list">
              {(vendorsByService[vendorService] || []).map((vendor) => (
                <article className={activeVendorId === vendor.id ? "vendor-card active" : "vendor-card"} key={vendor.id}>
                  <button className="vendor-select" type="button" onClick={() => selectVendor(vendor.id)}>
                    <b>{vendor.name}</b><small>{vendor.address || "Address not added"}</small>
                  </button>
                  <div className="vendor-actions">
                    <button type="button" onClick={() => editVendor(vendor)}>Edit</button>
                    <button type="button" onClick={() => deleteVendor(vendor.id)}>Delete</button>
                  </div>
                  {activeVendorId === vendor.id && (
                    <div className="menu-manager">
                      <h3>Menu & Stock Items</h3>
                      {vendor.items.map((item) => (
                        <div className="menu-item" key={item.id}>
                          <span><b>{item.name}</b>{item.price && <small>₹{item.price} · Stock: {item.stock || "0"}</small>}</span>
                          <div><button type="button" onClick={() => editMenuItem(item)}>Edit Item</button><button type="button" onClick={() => deleteMenuItem(item.id)}>Delete Item</button></div>
                        </div>
                      ))}
                      <form className="menu-form" onSubmit={saveMenuItem}>
                        <input required value={menuItemName} onChange={(event) => setMenuItemName(event.target.value)} placeholder="Item name" />
                        <input value={menuItemPrice} onChange={(event) => setMenuItemPrice(event.target.value)} placeholder="Price" />
                        <input value={menuItemStock} onChange={(event) => setMenuItemStock(event.target.value)} placeholder="Stock quantity" />
                        <button type="submit">{editingMenuItemId ? "Update Item" : "Add Item"}</button>
                      </form>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      <main>
        {adminDashboard ? (
          <section className="admin-dashboard">
            <div className="dashboard-heading">
              <div><p className="eyebrow">ADMIN CONTROL</p><h1>Service Control Dashboard</h1></div>
              <span>Uday · Admin</span>
            </div>
            <div className="dashboard-stats">
              <article><b>{managedServices.length}</b><span>Services</span></article>
              <article><b>{Object.values(serviceStatus).filter(Boolean).length}</b><span>Active</span></article>
              <article><b>11</b><span>Delivery Areas</span></article>
            </div>
            <div className="dashboard-actions">
              <h2>Manage Services</h2>
              <div>
                <button type="button" className="secondary-button" onClick={() => setStockManagerOpen(true)}>+ Create Stock Manager</button>
                <button type="button" className="primary-button" onClick={openAddService}>+ Add Service</button>
              </div>
            </div>
            <div className="dashboard-services">
              {managedServices.map((service) => (
                <article key={service.name}>
                  {service.image && <img className="managed-service-logo" src={service.image} alt="" />}
                  <div><b>{service.name}</b><small>{serviceStatus[service.name] ? "Accepting orders" : "Service paused"}</small></div>
                  <button
                    className={serviceStatus[service.name] ? "status-toggle active" : "status-toggle"}
                    type="button"
                    aria-pressed={serviceStatus[service.name]}
                    onClick={() => setServiceStatus((current) => ({ ...current, [service.name]: !current[service.name] }))}
                  >
                    {serviceStatus[service.name] ? "Active" : "Paused"}
                  </button>
                  <div className="service-actions">
                    <button type="button" onClick={() => openVendorManager(service.name)}>Shops / Menu</button>
                    <button type="button" onClick={() => openEditService(service.name, service.image)}>Edit</button>
                    <button type="button" onClick={() => deleteService(service.name)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
            <div className="dashboard-stock">
              <h2>Stock & Delivery Areas</h2>
              <p>Jangaon city and nearby villages are enabled for doorstep delivery.</p>
              {stockManagers.length > 0 && <p>Stock Managers: {stockManagers.join(", ")}</p>}
              <button className="primary-button" type="button">Open Stock Master Panel</button>
            </div>
          </section>
        ) : servicesScreen ? (
          publicSelectedVendor !== null ? (
            (() => {
              const vendor = (vendorsByService[publicSelectedService] || []).find((item) => item.id === publicSelectedVendor);
              if (!vendor) return null;
              return (
                <section className="public-shop-screen standalone-services">
                  <button className="back-button" type="button" onClick={() => { setPublicSelectedVendor(null); setActiveVendorId(null); }}>← Back to shops</button>
                  <p className="eyebrow">{publicSelectedService}</p>
                  <h1>{vendor.name}</h1>
                  <p>{vendor.address || "Address not added"}</p>
                  <h2>Available Items</h2>
                  <div className="public-items">
                    {vendor.items.map((item) => (
                      <article key={item.id}>
                        <div><b>{item.name}</b><small>₹{item.price || "0"} · Stock: {item.stock || "0"}</small></div>
                        <div><button type="button" onClick={() => editMenuItem(item)}>Edit</button><button type="button" onClick={() => deleteMenuItem(item.id)}>Delete</button></div>
                      </article>
                    ))}
                  </div>
                  <form className="public-item-form" onSubmit={saveMenuItem}>
                    <input required value={menuItemName} onChange={(event) => setMenuItemName(event.target.value)} placeholder="Item name" />
                    <input value={menuItemPrice} onChange={(event) => setMenuItemPrice(event.target.value)} placeholder="Price" />
                    <input value={menuItemStock} onChange={(event) => setMenuItemStock(event.target.value)} placeholder="Stock quantity" />
                    <button type="submit">{editingMenuItemId ? "Update Item" : "Add New Item"}</button>
                  </form>
                </section>
              );
            })()
          ) : publicSelectedService ? (
            <section className="public-service-screen standalone-services">
              <button className="back-button" type="button" onClick={() => setPublicSelectedService("")}>← Back to services</button>
              <p className="eyebrow">CHOOSE A SHOP / RESTAURANT</p>
              <h1>{publicSelectedService}</h1>
              <button className="primary-button" type="button" onClick={() => openVendorManager(publicSelectedService)}>+ Add Shop / Restaurant</button>
              <div className="public-vendor-grid">
                {(vendorsByService[publicSelectedService] || []).map((vendor) => (
                  <article key={vendor.id}>
                    <button type="button" className="public-vendor-open" onClick={() => { setPublicSelectedVendor(vendor.id); selectVendor(vendor.id, publicSelectedService); }}>
                      <b>{vendor.name}</b><small>{vendor.address || "Address not added"}</small><span>{vendor.items.length} items</span>
                    </button>
                    <div className="public-vendor-actions">
                      <button type="button" onClick={() => { openVendorManager(publicSelectedService); setEditingVendorId(vendor.id); setVendorName(vendor.name); setVendorAddress(vendor.address); }}>Edit</button>
                      <button type="button" onClick={() => deleteVendor(vendor.id, publicSelectedService)}>Delete</button>
                    </div>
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
                    <span>View shops / restaurants →</span>
                  </button>
                ))}
              </div>
            </section>
          )
        ) : (
          <>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="eyebrow">JANGAON DISTRICT · TELANGANA</p>
            <h1>Fresh essentials at your <em>doorstep.</em></h1>
            <p className="hero-text">Food, milk, fruits, vegetables, meat and medicines delivered across Jangaon city and nearby villages.</p>
            <div className="hero-actions">
              <a className="primary-button" href="#/services" onClick={() => setServicesScreen(true)}>Order now <span>→</span></a>
            </div>
            <div className="trust">
              <div className="avatars"><span>👩🏽</span><span>👨🏻</span><span>👩🏼</span></div>
              <div><b>Local & trusted</b><small>Serving Jangaon families</small></div>
            </div>
          </div>
          <div className="hero-visual">
            <img className="hero-full-image" src="https://images.pexels.com/photos/4393426/pexels-photo-4393426.jpeg?auto=compress&cs=tinysrgb&w=900" alt="Delivery rider" />
            <div className="hero-essentials" aria-label="Food, medicines, groceries, fruits and milk">
              <div><img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=180&q=85" alt="Food" /></div>
              <div><img src="https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=180&q=85" alt="Medicines" /></div>
              <div><img src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=180&q=85" alt="Groceries" /></div>
              <div><img src="https://images.unsplash.com/photo-1619566636858-adf3ef4640b1?auto=format&fit=crop&w=180&q=85" alt="Fruits" /></div>
              <div><img src="https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=180&q=85" alt="Milk" /></div>
            </div>
          </div>
        </section>

        <div className="service-area">
          <b>Delivery area</b>
          Jangaon · Bachannapet · Cherial · Palakurthy · Station Ghanpur · Devaruppala · Lingala Ghanpur · Narmetta · Zaffergadh · Kodakandla · Raghunathpalli
        </div>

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

        <section className="products section" id="products">
          <div className="section-heading">
            <div><p className="eyebrow">POPULAR TODAY</p><h2>Jangaon favourites</h2></div>
          </div>
          <div className="product-grid">
            {products.map((product) => (
              <article className="product-card" key={product.name}>
                <img src={product.image} alt={product.name} />
                <div className="product-info">
                  <div><h3>{product.name}</h3><small>{product.size}</small></div>
                  <div className="buy-row"><b>₹{product.price}</b><button onClick={() => setCartCount(cartCount + 1)} aria-label={`Add ${product.name} to cart`}>+</button></div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="about section" id="about">
          <img src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=85" alt="Fresh grocery market" />
          <div><p className="eyebrow">ABOUT RING4DELIVERY</p><h2>Jangaon’s everyday delivery partner.</h2><p>Built for Jangaon district, we connect households in the city and surrounding villages to trusted local suppliers for fresh food, milk, produce, meat and essential medicines.</p><a className="primary-button" href="#contact">Get in touch</a></div>
        </section>

        <section className="contact section" id="contact">
          <div><p className="eyebrow">CONTACT US</p><h2>Let’s talk.</h2><p>Questions, feedback or partnership ideas? We’d love to hear from you.</p><div className="contact-details"><b>hello@ring4delivery.com</b><b>+91 98765 43210</b></div></div>
          <form onSubmit={submitContact}>
            <label>Name<input name="name" required placeholder="Your name" /></label>
            <label>Email<input name="email" type="email" required placeholder="you@example.com" /></label>
            <label>Message<textarea name="message" required placeholder="How can we help?" /></label>
            <button className="primary-button" type="submit">Send message →</button>
            {submitted && <p className="success">Thanks! We’ll get back to you soon.</p>}
          </form>
        </section>
          </>
        )}
      </main>

      <footer><a className="brand" href="#/" onClick={() => setServicesScreen(false)}><span className="brand-mark">R4</span><span>Ring<span>4</span>Delivery</span></a><p>Daily essentials, delivered with care.</p><small>© 2026 Ring4Delivery</small></footer>
    </>
  );
}

export default App;

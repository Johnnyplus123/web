/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShoppingBag, 
  ArrowRight, 
  ShoppingCart, 
  AlertCircle,
  Loader2,
  ArrowLeft,
  Plus,
  Minus,
  Share2
} from 'lucide-react';

// --- CONFIGURATION ---
// @ts-ignore
const SHOPIFY_DOMAIN = import.meta.env.VITE_SHOPIFY_STORE_DOMAIN || 'mock.myshopify.com';
// @ts-ignore
const SHOPIFY_ACCESS_TOKEN = import.meta.env.VITE_SHOPIFY_STOREFRONT_ACCESS_TOKEN || '';

// --- TYPES ---
interface ShopifyImage {
  url: string;
  altText: string | null;
}

interface Price {
  amount: string;
  currencyCode: string;
}

interface Product {
  id: string;
  title: string;
  productType: string;
  description: string;
  images: {
    edges: Array<{ node: ShopifyImage }>;
  };
  priceRange: {
    minVariantPrice: Price;
  };
}

interface ShopifyResponse {
  data: {
    products: {
      edges: Array<{ node: Product }>;
    };
  };
}

interface UserLocation {
  country: string;
  currency: string;
}

// --- MOCK DATA (Fallback for preview if no credentials) ---
const MOCK_PRODUCTS: Product[] = [
  {
    id: '1',
    title: 'Ethereal Candle',
    productType: 'Home Decor',
    description: 'A scent that transcends space and time.',
    images: { edges: [{ node: { url: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?q=80&w=800', altText: 'Candle' } }] },
    priceRange: { minVariantPrice: { amount: '45.00', currencyCode: 'USD' } }
  },
  {
    id: '2',
    title: 'Solar Chronograph',
    productType: 'Accessories',
    description: 'Precision engineered for the modern explorer.',
    images: { edges: [{ node: { url: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?q=80&w=800', altText: 'Watch' } }] },
    priceRange: { minVariantPrice: { amount: '299.00', currencyCode: 'USD' } }
  },
  {
    id: '3',
    title: 'Nordic Lounge Chair',
    productType: 'Furniture',
    description: 'Minimalist comfort for your sanctuary.',
    images: { edges: [{ node: { url: 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?q=80&w=800', altText: 'Chair' } }] },
    priceRange: { minVariantPrice: { amount: '850.00', currencyCode: 'USD' } }
  },
  {
    id: '4',
    title: 'Obsidian Notebook',
    productType: 'Stationery',
    description: 'Capture your thoughts in style.',
    images: { edges: [{ node: { url: 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?q=80&w=800', altText: 'Notebook' } }] },
    priceRange: { minVariantPrice: { amount: '28.00', currencyCode: 'USD' } }
  }
];

// --- API SERVICES ---
const detectUserCountry = async (): Promise<string> => {
  try {
    const response = await fetch('https://ipapi.co/json/');
    const data = await response.json();
    return data.country_code || 'US';
  } catch (error) {
    console.error('Location detection failed:', error);
    return 'US'; // Default fallback
  }
};

const fetchProducts = async (countryCode: string = 'US'): Promise<Product[]> => {
  if (!SHOPIFY_ACCESS_TOKEN || SHOPIFY_DOMAIN === 'mock.myshopify.com') {
    // Return mock data if credentials are missing
    await new Promise(resolve => setTimeout(resolve, 1500));
    return MOCK_PRODUCTS;
  }

  const query = `
    query getProducts($country: CountryCode) @inContext(country: $country) {
      products(first: 12) {
        edges {
          node {
            id
            title
            productType
            description
            images(first: 1) {
              edges {
                node {
                  url
                  altText
                }
              }
            }
            priceRange {
              minVariantPrice {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  `;

  const response = await fetch(`https://${SHOPIFY_DOMAIN}/api/2023-10/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': SHOPIFY_ACCESS_TOKEN,
    },
    body: JSON.stringify({ 
      query,
      variables: { country: countryCode }
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch from Shopify. Check your domain and token.');
  }

  const json: ShopifyResponse = await response.json();
  return json.data.products.edges.map(edge => edge.node);
};

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userCountry, setUserCountry] = useState<string>('US');

  // Routing State
  const [currentView, setCurrentView] = useState<'home' | 'all' | 'product'>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  useEffect(() => {
    // Force light theme as theme switcher is removed
    document.documentElement.classList.remove('dark');
    
    const loadData = async () => {
      try {
        const country = await detectUserCountry();
        setUserCountry(country);
        const data = await fetchProducts(country);
        setProducts(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An unknown error occurred');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const navigateToProduct = (product: Product) => {
    setSelectedProduct(product);
    setCurrentView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHome = () => {
    setCurrentView('home');
    setSelectedProduct(null);
  };

  const navigateToFullCatalog = () => {
    setCurrentView('all');
    setSelectedProduct(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Classification into exactly 3 categories
  const classifiedCategories = useMemo(() => {
    const categories = {
      'The Living Space': [] as Product[],
      'Personal Accessories': [] as Product[],
      'Modern Studio': [] as Product[]
    };

    products.forEach(p => {
      const type = (p.productType || '').toLowerCase();
      if (type.includes('home') || type.includes('decor') || type.includes('chair') || type.includes('furniture')) {
        categories['The Living Space'].push(p);
      } else if (type.includes('watch') || type.includes('accessories') || type.includes('jewelry')) {
        categories['Personal Accessories'].push(p);
      } else {
        categories['Modern Studio'].push(p);
      }
    });

    return categories;
  }, [products]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}
          className="mb-4"
        >
          <Loader2 className="w-10 h-10 text-accent opacity-20" />
        </motion.div>
        <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-300">Synchronizing Storefront</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-sm w-full bg-white p-12 rounded-lg text-center shadow-sm border border-slate-100">
          <AlertCircle className="w-12 h-12 text-slate-300 mx-auto mb-6" />
          <h2 className="text-xl font-display font-medium mb-4">Request Halted</h2>
          <p className="text-slate-400 text-sm mb-8 leading-relaxed">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="w-full py-4 border border-slate-900 text-slate-900 font-bold hover:bg-slate-900 hover:text-white transition-all text-xs uppercase tracking-widest"
          >
            Reconnect
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen font-sans bg-white text-slate-900">
      {/* Editorial Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-sm border-b border-slate-100">
        <div className="max-w-[1600px] mx-auto px-8 lg:px-16 h-20 flex items-center justify-between">
          <nav className="hidden lg:flex items-center gap-10">
            <button onClick={navigateToHome} className={`nav-item ${currentView === 'home' ? 'text-accent' : ''}`}>Home</button>
            <button onClick={navigateToFullCatalog} className={`nav-item ${currentView === 'all' ? 'text-accent' : ''}`}>Catalog</button>
            <a href="#" className="nav-item">Editorial</a>
          </nav>

          <div className="flex items-center gap-2">
            <button onClick={navigateToHome} className="text-2xl font-display font-bold tracking-tighter uppercase whitespace-nowrap outline-none">LUXE_STORE</button>
          </div>

          <div className="flex items-center gap-8">
            <button className="nav-item hidden sm:block">Search</button>
            <div className="relative group cursor-pointer">
              <ShoppingCart className="w-5 h-5 text-slate-900 group-hover:text-accent transition-colors" />
              <span className="absolute -top-2 -right-2 bg-slate-900 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">0</span>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {currentView === 'home' ? (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Hero / Visual Structure */}
            <section className="pt-48 pb-32 px-8 lg:px-16 border-b border-slate-100 bg-slate-50">
              <div className="max-w-[1600px] mx-auto text-center">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1 }}
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-slate-400 mb-6">Edition No. 04 — Modern Essentials</p>
                  <h1 className="text-6xl md:text-8xl lg:text-9xl font-display font-bold tracking-tighter leading-[0.85] mb-12">
                    CURATED <br/><span className="text-slate-300">FOR THE</span> MODERNIST
                  </h1>
                  <div className="w-px h-24 bg-slate-200 mx-auto"></div>
                </motion.div>
              </div>
            </section>

            {/* Grid Collections */}
            <main className="max-w-[1600px] mx-auto px-8 lg:px-16 py-32">
              {(Object.entries(classifiedCategories) as [string, Product[]][]).map(([category, catProducts]) => (
                <div key={category} className="mb-48 last:mb-0">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16 px-4">
                    <div className="max-w-xl">
                      <h2 className="text-4xl md:text-6xl font-display font-bold tracking-tight mb-4">{category}</h2>
                      <p className="text-slate-400 font-light leading-relaxed">Discover a selection of meticulously designed pieces that define {category.toLowerCase()}. Balanced, functional, and enduring.</p>
                    </div>
                    <button 
                      onClick={navigateToFullCatalog}
                      className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.2em] border-b-2 border-slate-900 pb-2 hover:text-accent hover:border-accent transition-all group shrink-0"
                    >
                      View More {category.split(' ')[1]}
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-16">
                    {catProducts.length > 0 ? (
                      catProducts.slice(0, 4).map((product, index) => (
                        <ProductCard 
                          key={product.id} 
                          product={product} 
                          index={index} 
                          onClick={() => navigateToProduct(product)}
                        />
                      ))
                    ) : (
                      <div className="col-span-full py-20 bg-slate-50 border border-dashed border-slate-200 rounded-lg flex items-center justify-center">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">No entries in this segment</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </main>
          </motion.div>
        ) : currentView === 'all' ? (
          <motion.div
            key="all"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <FullCatalogPage 
              products={products} 
              onNavigateToProduct={navigateToProduct}
            />
          </motion.div>
        ) : (
          <motion.div
            key="product"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            {selectedProduct && (
              <ProductDetailPage 
                product={selectedProduct} 
                allProducts={products}
                onBack={navigateToHome}
                onNavigateToProduct={navigateToProduct}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-32 px-8 lg:px-16">
        <div className="max-w-[1600px] mx-auto">
          <div className="grid lg:grid-cols-4 gap-24 mb-32">
            <div className="col-span-2">
              <h3 className="text-2xl font-display font-bold tracking-tight uppercase mb-8">LUXE_STORE</h3>
              <p className="text-slate-400 font-light leading-relaxed max-w-sm">
                A premium headless commerce experience powered by the Shopify Storefront API. Designed for the discerning digital curator.
              </p>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500 mb-8">Segments</h4>
              <ul className="space-y-4 text-sm font-light text-slate-300">
                <li><a href="#" className="hover:text-white transition-colors">Living Space</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Personal Pieces</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Studio Collection</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-[0.3em] text-slate-500 mb-8">Connect</h4>
              <ul className="space-y-4 text-sm font-light text-slate-300">
                <li><a href="#" className="hover:text-white transition-colors">Journal</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Instagram</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Archive</a></li>
              </ul>
            </div>
          </div>
          <div className="pt-12 border-t border-white/5 flex flex-col md:flex-row justify-between gap-8 text-[10px] font-bold uppercase tracking-[0.3em] text-slate-600">
            <p>DESIGNED IN LONDON • POWERED BY SHOPIFY</p>
            <p>© 2024 ALL RIGHTS RESERVED</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FullCatalogPage({ products, onNavigateToProduct }: { 
  products: Product[]; 
  onNavigateToProduct: (product: Product) => void;
}) {
  const [filter, setFilter] = useState('All');
  const categories = ['All', ...Array.from(new Set(products.map(p => p.productType || 'Curated')))];

  const filteredProducts = useMemo(() => {
    if (filter === 'All') return products;
    return products.filter(p => (p.productType || 'Curated') === filter);
  }, [filter, products]);

  return (
    <main className="max-w-[1600px] mx-auto px-8 lg:px-16 py-48">
      <div className="mb-24">
        <h2 className="text-6xl md:text-8xl font-display font-bold tracking-tighter mb-12">FULL <br/><span className="text-slate-300 transition-colors hover:text-accent cursor-default">COLLECTION</span></h2>
        
        <div className="flex flex-wrap gap-4 border-b border-slate-100 pb-8">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`text-[10px] font-bold uppercase tracking-[0.3em] px-6 py-3 rounded-full transition-all ${
                filter === cat 
                ? 'bg-slate-900 text-white' 
                : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-20">
        {filteredProducts.map((product, index) => (
          <ProductCard 
            key={product.id} 
            product={product} 
            index={index} 
            onClick={() => onNavigateToProduct(product)} 
          />
        ))}
      </div>

      {filteredProducts.length === 0 && (
        <div className="py-40 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-slate-300 italic">No items found for this selection</p>
        </div>
      )}
    </main>
  );
}

interface ProductCardProps {
  key?: string;
  product: Product;
  index: number;
  onClick?: () => void;
}

function ProductCard({ product, index, onClick }: ProductCardProps) {
  const imageUrl = product.images.edges[0]?.node.url || 'https://via.placeholder.com/800';
  const price = product.priceRange.minVariantPrice;

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: (index % 4) * 0.1, ease: [0.22, 1, 0.36, 1] }}
      viewport={{ once: true, margin: '-50px' }}
      className="group cursor-pointer"
      onClick={onClick}
    >
      <div className="editorial-card aspect-[4/5] relative mb-6">
        <img 
          src={imageUrl} 
          alt={product.title}
          className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 p-8 transform translate-y-8 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-500">
          <button className="w-full py-4 bg-slate-900 text-white font-bold text-[10px] uppercase tracking-widest hover:bg-accent transition-colors">
            Add to Selection
          </button>
        </div>
      </div>
      <div>
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-base font-medium text-slate-900 group-hover:text-accent transition-colors line-clamp-1">{product.title}</h3>
          <span className="text-sm font-semibold text-slate-400">
            {new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currencyCode }).format(Number(price.amount))}
          </span>
        </div>
        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">
          Ref. {product.id.split('/').pop()?.slice(-6) || index.toString().padStart(6, '0')}
        </p>
      </div>
    </motion.div>
  );
}

function ProductDetailPage({ product, allProducts, onBack, onNavigateToProduct }: { 
  product: Product; 
  allProducts: Product[]; 
  onBack: () => void;
  onNavigateToProduct: (product: Product) => void;
}) {
  const imageUrl = product.images.edges[0]?.node.url || 'https://via.placeholder.com/800';
  const price = product.priceRange.minVariantPrice;
  const [quantity, setQuantity] = useState(1);

  const suggestedProducts = useMemo(() => {
    return allProducts
      .filter(p => p.id !== product.id && (p.productType === product.productType || !product.productType))
      .slice(0, 4);
  }, [product, allProducts]);

  return (
    <div className="pt-32 pb-20 bg-white">
      <div className="max-w-[1600px] mx-auto px-8 lg:px-16">
        {/* Back navigation */}
        <button 
          onClick={onBack}
          className="flex items-center gap-2 mb-12 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 hover:text-accent transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Collections
        </button>

        <div className="grid lg:grid-cols-2 gap-20 xl:gap-32 mb-40">
          {/* Main Image */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="editorial-card aspect-[4/5] bg-slate-50"
          >
            <img src={imageUrl} alt={product.title} className="w-full h-full object-cover" />
          </motion.div>

          {/* Details */}
          <motion.div
             initial={{ opacity: 0, x: 20 }}
             animate={{ opacity: 1, x: 0 }}
             className="flex flex-col justify-center"
          >
            <div className="mb-12">
              <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-slate-400 mb-4">
                {product.productType || 'Uncategorized Selection'}
              </p>
              <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight mb-8 leading-tight">
                {product.title}
              </h1>
              <p className="text-2xl font-display font-medium text-accent">
                {new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currencyCode }).format(Number(price.amount))}
              </p>
            </div>

            <div className="h-[1px] w-full bg-slate-100 mb-12"></div>

            <div className="mb-12">
              <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-300 mb-4">Description</h4>
              <p className="text-slate-500 font-light leading-relaxed text-lg max-w-lg">
                {product.description || 'A symbol of modern craftsmanship. This piece embodies our functional-ist design parameters, balancing utility with aesthetic permanence.'}
              </p>
            </div>

            <div className="flex flex-col gap-6 max-w-sm">
              <div className="flex items-center justify-between p-4 border border-slate-100 rounded-lg">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Quantity</span>
                <div className="flex items-center gap-4">
                  <button onClick={() => setQuantity(q => Math.max(1, q - 1))} className="p-1 hover:text-accent transition-colors"><Minus className="w-4 h-4" /></button>
                  <span className="text-sm font-bold min-w-8 text-center">{quantity}</span>
                  <button onClick={() => setQuantity(q => q + 1)} className="p-1 hover:text-accent transition-colors"><Plus className="w-4 h-4" /></button>
                </div>
              </div>
              
              <button className="w-full py-5 bg-slate-900 text-white font-bold text-xs uppercase tracking-[0.3em] hover:bg-accent transition-all active:scale-95">
                Add to Cart
              </button>

              <div className="flex gap-4">
                 <button className="flex-1 py-4 border border-slate-100 text-[10px] font-bold uppercase tracking-widest hover:border-slate-300 transition-colors flex items-center justify-center gap-2">
                   <Share2 className="w-3 h-3" /> Share
                 </button>
                 <button className="flex-1 py-4 border border-slate-100 text-[10px] font-bold uppercase tracking-widest hover:border-slate-300 transition-colors italic">
                   Free Worldwide Shipping
                 </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Suggested Products */}
        {suggestedProducts.length > 0 && (
          <div className="pt-32 border-t border-slate-100">
            <h3 className="text-4xl font-display font-bold tracking-tight mb-16 px-4">Suggested Pairings</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {suggestedProducts.map((p, index) => (
                <ProductCard 
                  key={p.id} 
                  product={p} 
                  index={index} 
                  onClick={() => onNavigateToProduct(p)} 
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

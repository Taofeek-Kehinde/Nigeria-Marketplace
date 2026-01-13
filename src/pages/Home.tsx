import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FaSearch, FaFilter, FaMapMarkerAlt, FaTag, FaPhone, FaWhatsapp, FaStar, FaEye, FaHeart, FaArrowRight, FaUpload, FaTimes } from 'react-icons/fa';
import { db } from '../firebase/config';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { NIGERIAN_STATES } from '../types';
import '../../styles/Home.css';

// Custom professional alert function
const showAlert = (message: string, type = "success") => {
  const alertBox = document.createElement("div");
  alertBox.textContent = message;
  alertBox.style.position = "fixed";
  alertBox.style.top = "20px";
  alertBox.style.textShadow = "0 1px 2px rgba(0,0,0,0.1)";
  alertBox.style.right = "20px";
  alertBox.style.padding = "15px 20px";
  alertBox.style.fontFamily = "Poppins, sans-serif";
  alertBox.style.fontSize = "14px";
  alertBox.style.fontWeight = "500";
  alertBox.style.color = "#333";
  alertBox.style.background = "#fff";
  alertBox.style.borderLeft = "5px solid " + (type === "error" ? "#f44336" : "#4CAF50");
  alertBox.style.borderRadius = "8px";
  alertBox.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
  alertBox.style.zIndex = "9999";
  alertBox.style.opacity = "0";
  alertBox.style.transform = "translateX(100%)";
  alertBox.style.transition = "all 0.4s ease";

  document.body.appendChild(alertBox);

  requestAnimationFrame(() => {
    alertBox.style.opacity = "1";
    alertBox.style.transform = "translateX(0)";
  });

  setTimeout(() => {
    alertBox.style.opacity = "0";
    alertBox.style.transform = "translateX(100%)";
    setTimeout(() => alertBox.remove(), 400);
  }, 3000);
};

// Category data
const CATEGORIES = [
  { id: 'phones', name: 'Phones', icon: '📱', color: '#3b82f6' },
  { id: 'cars', name: 'Cars', icon: '🚗', color: '#ef4444' },
  { id: 'real-estate', name: 'Real Estate', icon: '🏠', color: '#10b981' },
  { id: 'electronics', name: 'Electronics', icon: '💻', color: '#8b5cf6' },
  { id: 'fashion', name: 'Fashion', icon: '👕', color: '#ec4899' },
  { id: 'services', name: 'Services', icon: '🔧', color: '#f59e0b' },
  { id: 'others', name: 'Others', icon: '📦', color: '#6b7280' },
];

// Mock data for initial display
const MOCK_LISTINGS = [
  {
    id: '1',
    title: 'iPhone 13 Pro Max 256GB',
    description: 'Brand new, unopened iPhone 13 Pro Max with warranty. Pacific Blue color.',
    price: 750000,
    category: 'phones',
    condition: 'new' as const,
    location: 'Lagos',
    images: ['https://images.unsplash.com/photo-1632661674596-df8be070a5c5?w=400&h=300&fit=crop'],
    contactNumber: '08012345678',
    userId: 'user1',
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15'),
    views: 124,
    likes: 18
  },
  {
    id: '2',
    title: 'Toyota Camry 2018',
    description: 'Clean used Toyota Camry, well maintained, accident-free. Perfect condition.',
    price: 5200000,
    category: 'cars',
    condition: 'used' as const,
    location: 'Abuja',
    images: ['https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=400&h=300&fit=crop'],
    contactNumber: '08023456789',
    userId: 'user2',
    createdAt: new Date('2024-01-10'),
    updatedAt: new Date('2024-01-10'),
    views: 89,
    likes: 12
  },
  {
    id: '3',
    title: '3-Bedroom Flat Lekki',
    description: 'Fully furnished 3-bedroom flat with swimming pool and 24hrs security.',
    price: 45000000,
    category: 'real-estate',
    condition: 'new' as const,
    location: 'Lagos',
    images: ['https://images.unsplash.com/photo-1518780664697-55e3ad937233?w=400&h=300&fit=crop'],
    contactNumber: '08034567890',
    userId: 'user3',
    createdAt: new Date('2024-01-05'),
    updatedAt: new Date('2024-01-05'),
    views: 156,
    likes: 24
  },
  {
    id: '4',
    title: 'MacBook Pro M2 2023',
    description: '16GB RAM, 512GB SSD. Lightly used for 3 months, like new condition.',
    price: 1200000,
    category: 'electronics',
    condition: 'used' as const,
    location: 'Port Harcourt',
    images: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400&h=300&fit=crop'],
    contactNumber: '08045678901',
    userId: 'user4',
    createdAt: new Date('2024-01-12'),
    updatedAt: new Date('2024-01-12'),
    views: 67,
    likes: 8
  },
  {
    id: '5',
    title: 'Designer Handbag Collection',
    description: 'Authentic designer handbags from Chanel, Louis Vuitton, and Gucci.',
    price: 850000,
    category: 'fashion',
    condition: 'used' as const,
    location: 'Abuja',
    images: ['https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400&h=300&fit=crop'],
    contactNumber: '08056789012',
    userId: 'user5',
    createdAt: new Date('2024-01-08'),
    updatedAt: new Date('2024-01-08'),
    views: 45,
    likes: 6
  },
  {
    id: '6',
    title: 'Web Development Services',
    description: 'Professional website development for businesses and individuals.',
    price: 250000,
    category: 'services',
    condition: 'new' as const,
    location: 'Lagos',
    images: ['https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400&h=300&fit=crop'],
    contactNumber: '08067890123',
    userId: 'user6',
    createdAt: new Date('2024-01-03'),
    updatedAt: new Date('2024-01-03'),
    views: 78,
    likes: 10
  },
];

const Home: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [listings, setListings] = useState(MOCK_LISTINGS);
  const [filteredListings, setFilteredListings] = useState(MOCK_LISTINGS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Filter states
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedState, setSelectedState] = useState<string>('all');
  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(100000000);
  const [selectedCondition, setSelectedCondition] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('newest');

  // Show alert when the page loads
  useEffect(() => {
    showAlert("All Items are Available here", "success");
  }, []);

  // Fetch listings from Firebase
  useEffect(() => {
    const fetchListings = async () => {
      setLoading(true);
      try {
        const listingsRef = collection(db, 'listings');
        const q = query(listingsRef, orderBy('createdAt', 'desc'), limit(50));
        const querySnapshot = await getDocs(q);
        
        const listingsData = querySnapshot.docs.map((doc: any) => ({
          id: doc.id,
          ...doc.data()
        }));
        
        setListings(listingsData);
        setFilteredListings(listingsData);
      } catch (error) {
        console.error('Error fetching listings:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchListings();
  }, []);

  // Apply filters
  useEffect(() => {
    let filtered = [...listings];

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(item =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(item => item.category === selectedCategory);
    }

    // State filter
    if (selectedState !== 'all') {
      filtered = filtered.filter(item => item.location === selectedState);
    }

    // Price filter
    filtered = filtered.filter(item => 
      item.price >= minPrice && item.price <= maxPrice
    );

    // Condition filter
    if (selectedCondition !== 'all') {
      filtered = filtered.filter(item => item.condition === selectedCondition);
    }

    // Sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'price-low':
          return a.price - b.price;
        case 'price-high':
          return b.price - a.price;
        case 'popular':
          return (b.views || 0) - (a.views || 0);
        case 'newest':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    setFilteredListings(filtered);
  }, [searchQuery, selectedCategory, selectedState, minPrice, maxPrice, selectedCondition, sortBy, listings]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
  };

  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedState('all');
    setMinPrice(0);
    setMaxPrice(100000000);
    setSelectedCondition('all');
    setSortBy('newest');
    setSearchQuery('');
  };

  const formatPrice = (price: number) => {
    if (price >= 1000000) {
      return `₦${(price / 1000000).toFixed(1)}M`;
    } else if (price >= 1000) {
      return `₦${(price / 1000).toFixed(0)}K`;
    }
    return `₦${price.toLocaleString()}`;
  };

  return (
    <div className="home-container">
      {/* Hero Section */}
      <div className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">Nigeria's Largest Marketplace</h1>
          <p className="hero-subtitle">
            Buy and sell anything from phones, cars, houses to electronics and fashion
          </p>
          
          {/* Main Search */}
          <form onSubmit={handleSearch} className="search-container">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="What are you looking for? e.g. iPhone, Toyota Camry, House in Lagos..."
              className="search-input"
            />
            <FaSearch className="search-icon" />
            <button
              type="submit"
              className="search-button"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="main-content">
        {/* Categories Section */}
        <div className="categories-section">
          <div className="section-header">
            <h2 className="section-title-main">Browse by Category</h2>
            <Link to="/Categories" className="view-all-link">
              View All <FaArrowRight />
            </Link>
          </div>
          <div className="categories-grid">
            {CATEGORIES.map(category => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`category-card ${selectedCategory === category.id ? 'active' : ''}`}
              >
                <div 
                  className="category-icon"
                  style={{ background: category.color }}
                >
                  {category.icon}
                </div>
                <div className="category-name">{category.name}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="content-grid">
          {/* Desktop Filters Sidebar */}
          <div className="filter-sidebar desktop-only">
            <div className="filter-header">
              <h2 className="filter-title">
                <FaFilter /> Filters
              </h2>
              <button onClick={clearFilters} className="clear-button">
                Clear All
              </button>
            </div>

            {/* Category Filter */}
            <div className="filter-section">
              <h3 className="section-title">Category</h3>
              <div className="radio-group">
                <label className="radio-label">
                  <input
                    type="radio"
                    name="category"
                    checked={selectedCategory === 'all'}
                    onChange={() => setSelectedCategory('all')}
                    className="radio-input"
                  />
                  <span className="radio-text">All Categories</span>
                </label>
                {CATEGORIES.map(cat => (
                  <label key={cat.id} className="radio-label">
                    <input
                      type="radio"
                      name="category"
                      checked={selectedCategory === cat.id}
                      onChange={() => setSelectedCategory(cat.id)}
                      className="radio-input"
                    />
                    <span className="radio-text">
                      <span>{cat.icon}</span>
                      {cat.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div className="filter-section">
              <h3 className="section-title">Price Range (₦)</h3>
              <div className="price-range">
                <div className="price-input-group">
                  <label className="price-label">Min</label>
                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) => setMinPrice(Number(e.target.value))}
                    className="price-input"
                    placeholder="0"
                  />
                </div>
                <div className="price-input-group">
                  <label className="price-label">Max</label>
                  <input
                    type="number"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="price-input"
                    placeholder="100000000"
                  />
                </div>
              </div>
              <div className="price-display">
                Selected: ₦{minPrice.toLocaleString()} - ₦{maxPrice.toLocaleString()}
              </div>
            </div>

            {/* Location Filter */}
            <div className="filter-section">
              <h3 className="section-title">
                <FaMapMarkerAlt /> Location
              </h3>
              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="filter-select"
              >
                <option value="all">All States</option>
                {NIGERIAN_STATES.map(state => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </div>

            {/* Condition Filter */}
            <div className="filter-section">
              <h3 className="section-title">Condition</h3>
              <div className="radio-group">
                <label className="radio-label">
                  <input
                    type="radio"
                    name="condition"
                    checked={selectedCondition === 'all'}
                    onChange={() => setSelectedCondition('all')}
                    className="radio-input"
                  />
                  <span className="radio-text">All Conditions</span>
                </label>
                <label className="radio-label">
                  <input
                    type="radio"
                    name="condition"
                    checked={selectedCondition === 'new'}
                    onChange={() => setSelectedCondition('new')}
                    className="radio-input"
                  />
                  <span className="radio-text">New</span>
                </label>
                <label className="radio-label">
                  <input
                    type="radio"
                    name="condition"
                    checked={selectedCondition === 'used'}
                    onChange={() => setSelectedCondition('used')}
                    className="radio-input"
                  />
                  <span className="radio-text">Used</span>
                </label>
              </div>
            </div>

            {/* Sort By */}
            <div className="filter-section">
              <h3 className="section-title">Sort By</h3>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="filter-select"
              >
                <option value="newest">Newest First</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="popular">Most Popular</option>
              </select>
            </div>
          </div>

          {/* Main Content */}
          <div className="main-content-area">
            <div className="results-header">
              <div>
                <h2 className="results-title">
                  Latest Items <span className="results-count">({filteredListings.length})</span>
                </h2>
                {selectedCategory !== 'all' && (
                  <p className="results-subtitle">
                    Showing {selectedCategory} items in {selectedState === 'all' ? 'all locations' : selectedState}
                  </p>
                )}
              </div>
              
              {/* Mobile Filter Toggle */}
              <button
                onClick={() => setIsFilterOpen(!isFilterOpen)}
                className="mobile-filter-button"
              >
                <FaFilter />
                Filters
              </button>
            </div>

            {/* Listings Grid */}
            {loading ? (
              <div className="loading-container">
                <div className="loading-spinner"></div>
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">😔</div>
                <h3 className="empty-title">No items found</h3>
                <p className="empty-text">Try adjusting your filters or search terms</p>
                <button
                  onClick={clearFilters}
                  className="btn-clear-filters"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="listings-grid">
                {filteredListings.map(listing => (
                  <div key={listing.id} className="listing-card">
                    {/* Image Section */}
                    <div className="listing-image-container">
                      <img
                        src={listing.images[0]}
                        alt={listing.title}
                        className="listing-image"
                      />
                      <span className={`condition-badge ${listing.condition === 'new' ? 'condition-new' : 'condition-used'}`}>
                        {listing.condition === 'new' ? 'NEW' : 'USED'}
                      </span>
                      <button className="like-button">
                        <FaHeart />
                      </button>
                    </div>

                    {/* Content Section */}
                    <div className="listing-content">
                      <div className="listing-header">
                        <h3 className="listing-title">{listing.title}</h3>
                        <div className="listing-price">{formatPrice(listing.price)}</div>
                      </div>
                      
                      <div className="listing-meta">
                        <div className="meta-item">
                          <FaMapMarkerAlt />
                          <span>{listing.location}</span>
                        </div>
                        <div className="meta-item">
                          <FaTag />
                          <span className="capitalize">{listing.category}</span>
                        </div>
                      </div>

                      <p className="listing-description">{listing.description}</p>

                      {/* Stats */}
                      <div className="listing-stats">
                        <div className="stat-group">
                          <div className="stat-item">
                            <FaEye /> {listing.views || 0}
                          </div>
                          <div className="stat-item">
                            <FaHeart /> {listing.likes || 0}
                          </div>
                        </div>
                        <div className="rating">
                          <FaStar />
                          <span>4.5</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="action-buttons">
                        <Link
                          to={`/item/${listing.id}`}
                          className="btn-view"
                        >
                          View Details
                        </Link>
                        <a
                          href={`https://wa.me/${listing.contactNumber}?text=I'm interested in your item: ${listing.title}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-whatsapp"
                          title="Contact via WhatsApp"
                        >
                          <FaWhatsapp />
                        </a>
                        <a
                          href={`tel:${listing.contactNumber}`}
                          className="btn-call"
                          title="Call Seller"
                        >
                          <FaPhone />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Load More Button */}
            {filteredListings.length > 0 && (
              <div style={{ textAlign: 'center', marginTop: '40px' }}>
                <button className="btn-clear-filters">
                  Load More Items
                </button>
              </div>
            )}

            {/* Featured Locations */}
            <div className="locations-section">
              <h2 className="section-title-main">Popular Locations</h2>
              <div className="locations-grid">
                {['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Enugu'].map(location => (
                  <button
                    key={location}
                    onClick={() => setSelectedState(location)}
                    className={`location-button ${selectedState === location ? 'active' : ''}`}
                  >
                    <FaMapMarkerAlt style={{ color: '#ef4444' }} />
                    <span>{location}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* How It Works Section */}
      <div className="how-it-works">
        <div className="how-it-works-content">
          <h2 className="how-it-works-title">How It Works</h2>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">1</div>
              <h3 className="step-title">Create Account</h3>
              <p className="step-description">Sign up for free in minutes</p>
            </div>
            <div className="step-card">
              <div className="step-number">2</div>
              <h3 className="step-title">Post Your Item</h3>
              <p className="step-description">Upload photos and details</p>
            </div>
            <div className="step-card">
              <div className="step-number">3</div>
              <h3 className="step-title">Sell & Earn</h3>
              <p className="step-description">Connect with buyers directly</p>
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="cta-section">
        <div className="cta-card">
          <h2 className="cta-title">Ready to Sell Your Items?</h2>
          <p className="cta-text">Join thousands of Nigerians making money on our platform</p>
          <Link to="/upload" className="btn-cta">
            <FaUpload />
            Start Selling Now
          </Link>
        </div>
      </div>

      {/* Mobile Filter Modal */}
      {isFilterOpen && (
        <div className="mobile-filter-modal">
          <div className="mobile-filter-content">
            <div className="mobile-filter-header">
              <h2 className="mobile-filter-title">Filters</h2>
              <button onClick={() => setIsFilterOpen(false)} className="close-button">
                <FaTimes />
              </button>
            </div>
            
            {/* Mobile Filter Content - Same as desktop but adapted */}
            <div className="filter-section">
              <h3 className="section-title">Category</h3>
              <div className="radio-group">
                <label className="radio-label">
                  <input
                    type="radio"
                    name="category-mobile"
                    checked={selectedCategory === 'all'}
                    onChange={() => setSelectedCategory('all')}
                    className="radio-input"
                  />
                  <span className="radio-text">All Categories</span>
                </label>
                {CATEGORIES.map(cat => (
                  <label key={cat.id} className="radio-label">
                    <input
                      type="radio"
                      name="category-mobile"
                      checked={selectedCategory === cat.id}
                      onChange={() => setSelectedCategory(cat.id)}
                      className="radio-input"
                    />
                    <span className="radio-text">
                      <span>{cat.icon}</span>
                      {cat.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="filter-section">
              <h3 className="section-title">Price Range (₦)</h3>
              <div className="price-range">
                <div className="price-input-group">
                  <label className="price-label">Min</label>
                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) => setMinPrice(Number(e.target.value))}
                    className="price-input"
                    placeholder="0"
                  />
                </div>
                <div className="price-input-group">
                  <label className="price-label">Max</label>
                  <input
                    type="number"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="price-input"
                    placeholder="100000000"
                  />
                </div>
              </div>
              <div className="price-display">
                Selected: ₦{minPrice.toLocaleString()} - ₦{maxPrice.toLocaleString()}
              </div>
            </div>

            <div className="filter-section">
              <h3 className="section-title">
                <FaMapMarkerAlt /> Location
              </h3>
              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="filter-select"
              >
                <option value="all">All States</option>
                {NIGERIAN_STATES.map(state => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </div>

            <button onClick={clearFilters} className="btn-clear-filters" style={{ width: '100%', marginTop: '20px' }}>
              Clear All Filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
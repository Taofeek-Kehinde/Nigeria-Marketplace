import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FaUser, FaChartLine, FaEdit, FaTrash, FaEye, FaWhatsapp, 
  FaPhone, FaCalendar, FaMapMarkerAlt, 
  FaPlus, FaSignOutAlt, FaCog, FaBell, FaSearch, FaTimes,
  FaCheck, FaExclamationTriangle, FaStore
} from 'react-icons/fa';
import { 
  collection, query, where, getDocs, deleteDoc, doc, 
  updateDoc, getDoc, orderBy} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '../firebase/config';

interface DashboardStats {
  totalListings: number;
  activeListings: number;
  totalViews: number;
  totalLikes: number;
  pendingListings: number;
  soldItems: number;
}

interface UserListing {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: 'new' | 'used' | 'used-like-new' | 'used-good' | 'used-fair';
  location: string;
  images: string[];
  contactNumber: string;
  status: 'active' | 'pending' | 'sold' | 'expired';
  views: number;
  likes: number;
  createdAt: Date;
  updatedAt: Date;
  whatsappLink: string;
}

// Custom professional alert function
const showAlert = (message: string, type = "success") => {
  const alertBox = document.createElement("div");
  alertBox.textContent = message;
  alertBox.style.position = "fixed";
  alertBox.style.top = "20px";
  alertBox.style.right = "20px";
  alertBox.style.padding = "15px 20px";
  alertBox.style.fontFamily = "Poppins, sans-serif";
  alertBox.style.fontSize = "14px";
  alertBox.style.fontWeight = "500";
  alertBox.style.color = "#fff";
   alertBox.style.background = "#2563eb";
  alertBox.style.textShadow = "0 1px 2px rgba(0,0,0,0.1)";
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

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [listings, setListings] = useState<UserListing[]>([]);
  const [filteredListings, setFilteredListings] = useState<UserListing[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalListings: 0,
    activeListings: 0,
    totalViews: 0,
    totalLikes: 0,
    pendingListings: 0,
    soldItems: 0,
  });
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'pending' | 'sold' | 'expired'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
  const [showStatusModal, setShowStatusModal] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<'active' | 'pending' | 'sold' | 'expired'>('active');

  // Show welcome alert when the page loads
  useEffect(() => {
    showAlert(" Welcome to Naija Market", "success");
  }, []);

  // Fetch user data and listings
  useEffect(() => {
    const fetchUserAndListings = async () => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        navigate('/login');
        return;
      }

      setUser(currentUser);

      try {
        // Fetch user document
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
          setUser({ ...currentUser, ...userDoc.data() });
        }

        // Fetch user's listings
        const listingsRef = collection(db, 'listings');
        const q = query(
          listingsRef,
          where('userId', '==', currentUser.uid),
          orderBy('createdAt', 'desc')
        );

        const querySnapshot = await getDocs(q);
        const listingsData: UserListing[] = [];

        let totalViews = 0;
        let totalLikes = 0;
        let activeListings = 0;
        let pendingListings = 0;
        let soldItems = 0;

        querySnapshot.forEach((doc) => {
          const data = doc.data();
          const listing: UserListing = {
            id: doc.id,
            title: data.title,
            description: data.description,
            price: data.price,
            category: data.category,
            condition: data.condition,
            location: data.location,
            images: data.images || [],
            contactNumber: data.contactNumber,
            status: data.status || 'active',
            views: data.views || 0,
            likes: data.likes || 0,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            whatsappLink: data.whatsappLink || `https://wa.me/${data.contactNumber}`,
          };

          listingsData.push(listing);

          // Calculate stats
          totalViews += listing.views;
          totalLikes += listing.likes;

          switch (listing.status) {
            case 'active':
              activeListings++;
              break;
            case 'pending':
              pendingListings++;
              break;
            case 'sold':
              soldItems++;
              break;
          }
        });

        setListings(listingsData);
        setFilteredListings(listingsData);
        setStats({
          totalListings: listingsData.length,
          activeListings,
          totalViews,
          totalLikes,
          pendingListings,
          soldItems,
        });
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserAndListings();
  }, [navigate]);

  // Filter listings based on tab and search
  useEffect(() => {
    let filtered = [...listings];

    // Filter by status tab
    if (activeTab !== 'all') {
      filtered = filtered.filter(listing => listing.status === activeTab);
    }

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(listing => listing.category === selectedCategory);
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(listing =>
        listing.title.toLowerCase().includes(query) ||
        listing.description.toLowerCase().includes(query) ||
        listing.location.toLowerCase().includes(query)
      );
    }

    setFilteredListings(filtered);
  }, [activeTab, selectedCategory, searchQuery, listings]);

  // Handle delete listing
  const handleDeleteListing = async (listingId: string) => {
    if (!window.confirm('Are you sure you want to delete this listing? This action cannot be undone.')) {
      return;
    }

    setDeleteLoading(listingId);

    try {
      await deleteDoc(doc(db, 'listings', listingId));
      
      // Update local state
      const updatedListings = listings.filter(listing => listing.id !== listingId);
      setListings(updatedListings);
      
      // Update stats
      const deletedListing = listings.find(l => l.id === listingId);
      if (deletedListing) {
        setStats(prev => ({
          ...prev,
          totalListings: prev.totalListings - 1,
          activeListings: deletedListing.status === 'active' ? prev.activeListings - 1 : prev.activeListings,
          pendingListings: deletedListing.status === 'pending' ? prev.pendingListings - 1 : prev.pendingListings,
          soldItems: deletedListing.status === 'sold' ? prev.soldItems - 1 : prev.soldItems,
          totalViews: prev.totalViews - deletedListing.views,
          totalLikes: prev.totalLikes - deletedListing.likes,
        }));
      }
    } catch (error) {
      console.error('Error deleting listing:', error);
      alert('Failed to delete listing. Please try again.');
    } finally {
      setDeleteLoading(null);
      setShowDeleteModal(null);
    }
  };

  // Handle status update
  const handleUpdateStatus = async (listingId: string) => {
    try {
      const listingRef = doc(db, 'listings', listingId);
      await updateDoc(listingRef, {
        status: newStatus,
        updatedAt: new Date(),
      });

      // Update local state
      setListings(prev => prev.map(listing => {
        if (listing.id === listingId) {
          const oldStatus = listing.status;
          const newListing = { ...listing, status: newStatus };
          
          // Update stats
          setStats(prevStats => {
            const updated = { ...prevStats };
            
            // Remove from old status
            if (oldStatus === 'active') updated.activeListings--;
            else if (oldStatus === 'pending') updated.pendingListings--;
            else if (oldStatus === 'sold') updated.soldItems--;
            
            // Add to new status
            if (newStatus === 'active') updated.activeListings++;
            else if (newStatus === 'pending') updated.pendingListings++;
            else if (newStatus === 'sold') updated.soldItems++;
            
            return updated;
          });

          return newListing;
        }
        return listing;
      }));

      setShowStatusModal(null);
      alert('Status updated successfully!');
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status. Please try again.');
    }
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/login');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  // Format price
  const formatPrice = (price: number) => {
    if (price >= 1000000) {
      return `₦${(price / 1000000).toFixed(1)}M`;
    } else if (price >= 1000) {
      return `₦${(price / 1000).toFixed(0)}K`;
    }
    return `₦${price}`;
  };

  // Format date
  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Get status badge color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'sold':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'expired':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // Get category icon
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'phones': return '📱';
      case 'cars': return '🚗';
      case 'real-estate': return '🏠';
      case 'electronics': return '💻';
      case 'fashion': return '👕';
      case 'services': return '🔧';
      default: return '📦';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="text-3xl font-bold mb-2">Seller Dashboard</h1>
              <p className="text-blue-100">
                Welcome back, {user?.displayName || user?.email?.split('@')[0] || 'Seller'}!
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <Link
                to="/upload"
                className="bg-white text-blue-600 px-6 py-3 rounded-full font-semibold hover:bg-gray-100 transition-colors flex items-center"
              >
                <FaPlus className="mr-2" />
                Post New Item
              </Link>
              <button
                onClick={handleLogout}
                className="px-4 py-2 border border-white rounded-lg hover:bg-white hover:text-blue-600 transition-colors flex items-center"
              >
                <FaSignOutAlt className="mr-2" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
              {/* User Profile */}
              <div className="text-center mb-6">
                <div className="w-24 h-24 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full mx-auto flex items-center justify-center mb-4 overflow-hidden">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <FaUser className="text-white text-4xl" />
                  )}
                </div>
                <h2 className="text-xl font-bold text-gray-800">
                  {user?.displayName || 'User'}
                </h2>
                <p className="text-gray-600 text-sm">{user?.email}</p>
                <p className="text-gray-600 text-sm mt-1">
                  <FaPhone className="inline mr-1" /> {user?.phone || 'No phone number'}
                </p>
                <Link
                  to="/profile/edit"
                  className="inline-block mt-4 text-blue-600 hover:text-blue-800 text-sm font-medium flex items-center justify-center"
                >
                  <FaCog className="mr-2" /> Edit Profile
                </Link>
              </div>

              {/* Quick Stats */}
              <div className="border-t pt-6">
                <h3 className="font-semibold text-gray-700 mb-4">Quick Stats</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Total Items</span>
                    <span className="font-bold text-blue-600">{stats.totalListings}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Active Items</span>
                    <span className="font-bold text-green-600">{stats.activeListings}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Total Views</span>
                    <span className="font-bold text-purple-600">{stats.totalViews}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Items Sold</span>
                    <span className="font-bold text-blue-600">{stats.soldItems}</span>
                  </div>
                </div>
              </div>

              {/* Quick Links */}
              <div className="border-t pt-6">
                <h3 className="font-semibold text-gray-700 mb-4">Quick Links</h3>
                <div className="space-y-2">
                  <Link
                    to="/"
                    className="flex items-center text-gray-700 hover:text-blue-600 p-2 rounded-lg hover:bg-blue-50"
                  >
                    <FaStore className="mr-3" />
                    Browse Marketplace
                  </Link>
                  <Link
                    to="/upload"
                    className="flex items-center text-gray-700 hover:text-blue-600 p-2 rounded-lg hover:bg-blue-50"
                  >
                    <FaPlus className="mr-3" />
                    Post New Item
                  </Link>
                  <Link
                    to="/messages"
                    className="flex items-center text-gray-700 hover:text-blue-600 p-2 rounded-lg hover:bg-blue-50"
                  >
                    <FaBell className="mr-3" />
                    Messages
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              <div className="bg-white rounded-xl shadow p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Active Listings</p>
                    <h3 className="text-2xl font-bold text-green-600 mt-1">{stats.activeListings}</h3>
                  </div>
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <FaCheck className="text-green-600 text-xl" />
                  </div>
                </div>
                <p className="text-gray-500 text-sm mt-2">
                  Items currently available for sale
                </p>
              </div>

              <div className="bg-white rounded-xl shadow p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Total Views</p>
                    <h3 className="text-2xl font-bold text-purple-600 mt-1">{stats.totalViews}</h3>
                  </div>
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                    <FaEye className="text-purple-600 text-xl" />
                  </div>
                </div>
                <p className="text-gray-500 text-sm mt-2">
                  Total views across all your listings
                </p>
              </div>

              <div className="bg-white rounded-xl shadow p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-500 text-sm">Items Sold</p>
                    <h3 className="text-2xl font-bold text-blue-600 mt-1">{stats.soldItems}</h3>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <FaChartLine className="text-blue-600 text-xl" />
                  </div>
                </div>
                <p className="text-gray-500 text-sm mt-2">
                  Successful sales on the platform
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <h2 className="text-xl font-bold text-gray-800">Your Listings</h2>
                
                <div className="flex flex-col sm:flex-row gap-4">
                  {/* Search */}
                  <div className="relative">
                    <FaSearch className="absolute left-3 top-3 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search your listings..."
                      className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-full sm:w-64"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                      >
                        <FaTimes />
                      </button>
                    )}
                  </div>

                  {/* Category Filter */}
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="all">All Categories</option>
                    <option value="phones">Phones</option>
                    <option value="cars">Cars</option>
                    <option value="real-estate">Real Estate</option>
                    <option value="electronics">Electronics</option>
                    <option value="fashion">Fashion</option>
                    <option value="services">Services</option>
                    <option value="others">Others</option>
                  </select>
                </div>
              </div>

              {/* Status Tabs */}
              <div className="flex flex-wrap gap-2 mb-6">
                {[
                  { id: 'all', label: 'All Items', count: listings.length },
                  { id: 'active', label: 'Active', count: stats.activeListings },
                  { id: 'pending', label: 'Pending', count: stats.pendingListings },
                  { id: 'sold', label: 'Sold', count: stats.soldItems },
                  { id: 'expired', label: 'Expired', count: listings.filter(l => l.status === 'expired').length },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                      activeTab === tab.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {tab.label}
                    <span className="ml-2 bg-white bg-opacity-20 px-2 py-1 rounded-full text-xs">
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Listings Table/Grid */}
              {filteredListings.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-5xl mb-4">📭</div>
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">
                    No listings found
                  </h3>
                  <p className="text-gray-600 mb-6">
                    {searchQuery || selectedCategory !== 'all' || activeTab !== 'all'
                      ? 'Try changing your filters or search terms'
                      : 'You haven\'t posted any items yet'}
                  </p>
                  <Link
                    to="/upload"
                    className="inline-flex items-center bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
                  >
                    <FaPlus className="mr-2" />
                    Post Your First Item
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredListings.map(listing => (
                    <div
                      key={listing.id}
                      className="border border-gray-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow"
                    >
                      <div className="flex flex-col md:flex-row">
                        {/* Image */}
                        <div className="md:w-48 h-48 md:h-auto">
                          <img
                            src={listing.images[0] || 'https://via.placeholder.com/400x300'}
                            alt={listing.title}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        {/* Content */}
                        <div className="flex-1 p-4">
                          <div className="flex flex-col md:flex-row md:items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h3 className="font-bold text-lg text-gray-800 mb-1">
                                    {listing.title}
                                  </h3>
                                  <div className="flex items-center flex-wrap gap-2 mb-2">
                                    <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(listing.status)}`}>
                                      {listing.status.toUpperCase()}
                                    </span>
                                    <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-medium">
                                      {getCategoryIcon(listing.category)} {listing.category}
                                    </span>
                                    <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                                      <FaMapMarkerAlt className="inline mr-1" />
                                      {listing.location}
                                    </span>
                                  </div>
                                </div>
                                <span className="text-xl font-bold text-blue-600">
                                  {formatPrice(listing.price)}
                                </span>
                              </div>

                              <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                                {listing.description}
                              </p>

                              {/* Stats and Dates */}
                              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                                <span className="flex items-center">
                                  <FaEye className="mr-1" />
                                  {listing.views} views
                                </span>
                                <span className="flex items-center">
                                  ❤️ {listing.likes} likes
                                </span>
                                <span className="flex items-center">
                                  <FaCalendar className="mr-1" />
                                  Posted: {formatDate(listing.createdAt)}
                                </span>
                                {listing.updatedAt > listing.createdAt && (
                                  <span className="flex items-center">
                                    Updated: {formatDate(listing.updatedAt)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t">
                            <Link
                              to={`/item/${listing.id}`}
                              className="flex-1 md:flex-none bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center"
                            >
                              <FaEye className="mr-2" />
                              View
                            </Link>
                            <Link
                              to={`/edit/${listing.id}`}
                              className="flex-1 md:flex-none bg-yellow-100 text-yellow-800 px-4 py-2 rounded-lg hover:bg-yellow-200 transition-colors flex items-center justify-center"
                            >
                              <FaEdit className="mr-2" />
                              Edit
                            </Link>
                            <button
                              onClick={() => {
                                setNewStatus(listing.status);
                                setShowStatusModal(listing.id);
                              }}
                              className="flex-1 md:flex-none bg-purple-100 text-purple-800 px-4 py-2 rounded-lg hover:bg-purple-200 transition-colors flex items-center justify-center"
                            >
                              <FaCheck className="mr-2" />
                              Status
                            </button>
                            <a
                              href={listing.whatsappLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 md:flex-none bg-green-100 text-green-800 px-4 py-2 rounded-lg hover:bg-green-200 transition-colors flex items-center justify-center"
                            >
                              <FaWhatsapp className="mr-2" />
                              Chat
                            </a>
                            <button
                              onClick={() => setShowDeleteModal(listing.id)}
                              disabled={deleteLoading === listing.id}
                              className="flex-1 md:flex-none bg-red-100 text-red-800 px-4 py-2 rounded-lg hover:bg-red-200 transition-colors flex items-center justify-center disabled:opacity-50"
                            >
                              {deleteLoading === listing.id ? (
                                <>
                                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-800 mr-2"></div>
                                  Deleting...
                                </>
                              ) : (
                                <>
                                  <FaTrash className="mr-2" />
                                  Delete
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Tips Section */}
            <div className="bg-gradient-to-r from-blue-50 to-blue-100 border border-blue-200 rounded-xl p-6">
              <h3 className="font-bold text-blue-800 mb-3 flex items-center">
                <FaExclamationTriangle className="mr-2" />
                Seller Tips
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="font-semibold text-blue-700 mb-2">Increase Visibility</h4>
                  <ul className="space-y-1 text-blue-600 text-sm">
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span>Use clear, well-lit photos</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span>Write detailed descriptions</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span>Price competitively</span>
                    </li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-blue-700 mb-2">Sales Success</h4>
                  <ul className="space-y-1 text-blue-600 text-sm">
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span>Be responsive to inquiries</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span>Update status when sold</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span>Leave reviews for buyers</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaTrash className="text-red-600 text-2xl" />
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Delete Listing</h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this listing? This action cannot be undone.
              </p>
              <div className="flex gap-4">
                <button
                  onClick={() => setShowDeleteModal(null)}
                  className="flex-1 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteListing(showDeleteModal)}
                  className="flex-1 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  Delete Listing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status Update Modal */}
      {showStatusModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaCheck className="text-blue-600 text-2xl" />
              </div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Update Status</h3>
              <p className="text-gray-600 mb-4">Select new status for this listing:</p>
              
              <div className="grid grid-cols-2 gap-3 mb-6">
                {[
                  { id: 'active', label: 'Active', color: 'bg-green-100 text-green-800' },
                  { id: 'pending', label: 'Pending', color: 'bg-yellow-100 text-yellow-800' },
                  { id: 'sold', label: 'Sold', color: 'bg-blue-100 text-blue-800' },
                  { id: 'expired', label: 'Expired', color: 'bg-gray-100 text-gray-800' },
                ].map(status => (
                  <button
                    key={status.id}
                    onClick={() => setNewStatus(status.id as any)}
                    className={`p-3 rounded-lg border ${
                      newStatus === status.id
                        ? 'border-blue-500 ring-2 ring-blue-200'
                        : 'border-gray-300'
                    } ${status.color}`}
                  >
                    {status.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => setShowStatusModal(null)}
                  className="flex-1 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleUpdateStatus(showStatusModal)}
                  className="flex-1 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Update Status
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
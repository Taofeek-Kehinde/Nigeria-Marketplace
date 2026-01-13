import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  FaWhatsapp, FaPhone, FaMapMarkerAlt, FaCalendar, 
  FaEye, FaHeart, FaShareAlt, FaArrowLeft, FaExclamationTriangle,
  FaStar, FaCheck, FaShippingFast,
  FaShieldAlt, FaCamera, FaArrowRight, FaArrowLeft as FaLeftArrow,
  FaFlag, FaBookmark
} from 'react-icons/fa';
import { doc, getDoc, updateDoc, increment, collection, query, where, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contex/AuthContext';

interface ItemDetails {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: 'new' | 'used' | 'used-like-new' | 'used-good' | 'used-fair';
  location: string;
  images: string[];
  contactNumber: string;
  userId: string;
  userEmail: string;
  userName: string;
  createdAt: Date;
  updatedAt: Date;
  views: number;
  likes: number;
  status: 'active' | 'pending' | 'sold' | 'expired';
  whatsappLink: string;
  specifications?: Record<string, string>;
}

interface RelatedItem {
  id: string;
  title: string;
  price: number;
  category: string;
  location: string;
  images: string[];
  condition: string;
  views: number;
}

const ItemDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [item, setItem] = useState<ItemDetails | null>(null);
  const [relatedItems, setRelatedItems] = useState<RelatedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [reportModal, setReportModal] = useState(false);
  const [saveModal, setSaveModal] = useState(false);
  const [shareModal, setShareModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');

  // Fetch item details
  useEffect(() => {
    const fetchItemDetails = async () => {
      if (!id) {
        setError('Item ID is required');
        setLoading(false);
        return;
      }

      try {
        const itemRef = doc(db, 'listings', id);
        const itemDoc = await getDoc(itemRef);

        if (!itemDoc.exists()) {
          setError('Item not found');
          setLoading(false);
          return;
        }

        const data = itemDoc.data();
        const itemData: ItemDetails = {
          id: itemDoc.id,
          title: data.title,
          description: data.description,
          price: data.price,
          category: data.category,
          condition: data.condition,
          location: data.location,
          images: data.images || [],
          contactNumber: data.contactNumber,
          userId: data.userId,
          userEmail: data.userEmail,
          userName: data.userName,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          views: data.views || 0,
          likes: data.likes || 0,
          status: data.status || 'active',
          whatsappLink: data.whatsappLink || `https://wa.me/${data.contactNumber}`,
          specifications: data.specifications || {},
        };

        setItem(itemData);
        
        // Update view count
        await updateDoc(itemRef, {
          views: increment(1)
        });

        // Check if user liked this item
        if (user) {
          const likedRef = doc(db, 'likes', `${user.uid}_${id}`);
          const likedDoc = await getDoc(likedRef);
          setIsLiked(likedDoc.exists());
        }

        // Fetch related items
        await fetchRelatedItems(itemData.category, itemData.location, id);

      } catch (error) {
        console.error('Error fetching item:', error);
        setError('Failed to load item details');
      } finally {
        setLoading(false);
      }
    };

    fetchItemDetails();
  }, [id, user]);

  // Fetch related items
  const fetchRelatedItems = async (category: string, location: string, excludeId: string) => {
    try {
      const listingsRef = collection(db, 'listings');
      
      // Query for same category OR same location
      const q1 = query(
        listingsRef,
        where('category', '==', category),
        where('status', '==', 'active'),
        limit(4)
      );

      const q2 = query(
        listingsRef,
        where('location', '==', location),
        where('status', '==', 'active'),
        limit(4)
      );

      const [categorySnapshot, locationSnapshot] = await Promise.all([
        getDocs(q1),
        getDocs(q2)
      ]);

      const related: RelatedItem[] = [];

      // Add items from category query
      categorySnapshot.forEach((doc: { id: string; data: () => any; }) => {
        if (doc.id !== excludeId && related.length < 6) {
          const data = doc.data();
          related.push({
            id: doc.id,
            title: data.title,
            price: data.price,
            category: data.category,
            location: data.location,
            images: data.images || [],
            condition: data.condition,
            views: data.views || 0,
          });
        }
      });

      // Add items from location query if needed
      if (related.length < 6) {
        locationSnapshot.forEach((doc: { id: string; data: () => any; }) => {
          if (doc.id !== excludeId && !related.find(item => item.id === doc.id) && related.length < 6) {
            const data = doc.data();
            related.push({
              id: doc.id,
              title: data.title,
              price: data.price,
              category: data.category,
              location: data.location,
              images: data.images || [],
              condition: data.condition,
              views: data.views || 0,
            });
          }
        });
      }

      setRelatedItems(related);
    } catch (error) {
      console.error('Error fetching related items:', error);
    }
  };

  // Handle like/unlike
  const handleLike = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (!item) return;

    try {
      const itemRef = doc(db, 'listings', item.id);

      if (isLiked) {
        // Unlike
        // await deleteDoc(likeRef);
        await updateDoc(itemRef, {
          likes: increment(-1)
        });
        setIsLiked(false);
        setItem(prev => prev ? { ...prev, likes: prev.likes - 1 } : null);
      } else {
        // Like
        // await setDoc(likeRef, {
        //   userId: user.uid,
        //   itemId: item.id,
        //   createdAt: new Date()
        // });
        await updateDoc(itemRef, {
          likes: increment(1)
        });
        setIsLiked(true);
        setItem(prev => prev ? { ...prev, likes: prev.likes + 1 } : null);
      }
    } catch (error) {
      console.error('Error updating like:', error);
    }
  };

  // Handle report
  const handleReport = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (!reportReason.trim()) {
      alert('Please select a reason for reporting');
      return;
    }

    try {
      // await setDoc(reportRef, {
      //   itemId: item?.id,
      //   userId: user.uid,
      //   reporterEmail: user.email,
      //   reason: reportReason,
      //   description: reportDescription,
      //   createdAt: new Date(),
      //   status: 'pending'
      // });

      alert('Thank you for your report. We will review it shortly.');
      setReportModal(false);
      setReportReason('');
      setReportDescription('');
    } catch (error) {
      console.error('Error submitting report:', error);
      alert('Failed to submit report. Please try again.');
    }
  };

  // Save item
  const handleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      // await setDoc(saveRef, {
      //   itemId: item?.id,
      //   userId: user.uid,
      //   savedAt: new Date()
      // });

      setSaveModal(true);
      setTimeout(() => setSaveModal(false), 2000);
    } catch (error) {
      console.error('Error saving item:', error);
    }
  };

  // Share item
  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: item?.title,
        text: `Check out this item: ${item?.title}`,
        url: window.location.href,
      });
    } else {
      setShareModal(true);
    }
  };

  // Copy link to clipboard
  const copyToClipboard = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Link copied to clipboard!');
    setShareModal(false);
  };

  // Format price
  const formatPrice = (price: number) => {
    if (price >= 1000000) {
      return `₦${(price / 1000000).toFixed(1)} million`;
    } else if (price >= 100000) {
      return `₦${(price / 1000).toFixed(0)}K`;
    } else if (price >= 1000) {
      return `₦${(price / 1000).toFixed(1)}K`;
    }
    return `₦${price}`;
  };

  // Format date
  const formatDate = (date: Date) => {
    const now = new Date();
    const itemDate = new Date(date);
    const diffInHours = (now.getTime() - itemDate.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)} hours ago`;
    } else if (diffInHours < 168) { // 7 days
      return `${Math.floor(diffInHours / 24)} days ago`;
    }
    return itemDate.toLocaleDateString('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  // Get condition label
  const getConditionLabel = (condition: string) => {
    switch (condition) {
      case 'new': return 'Brand New';
      case 'used-like-new': return 'Used - Like New';
      case 'used-good': return 'Used - Good';
      case 'used-fair': return 'Used - Fair';
      default: return 'Used';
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

  // Next/Previous image
  const nextImage = () => {
    if (item && item.images.length > 0) {
      setCurrentImageIndex((prev) => (prev + 1) % item.images.length);
    }
  };

  const prevImage = () => {
    if (item && item.images.length > 0) {
      setCurrentImageIndex((prev) => (prev - 1 + item.images.length) % item.images.length);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading item details...</p>
        </div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">😔</div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">
            {error || 'Item not found'}
          </h2>
          <p className="text-gray-600 mb-6">
            The item you're looking for doesn't exist or has been removed.
          </p>
          <Link
            to="/"
            className="inline-flex items-center bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
          >
            <FaArrowLeft className="mr-2" />
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Breadcrumb */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center text-sm text-gray-600">
            <Link to="/" className="hover:text-blue-600">Home</Link>
            <span className="mx-2">/</span>
            <Link to={`/?category=${item.category}`} className="hover:text-blue-600 capitalize">
              {item.category}
            </Link>
            <span className="mx-2">/</span>
            <span className="text-gray-800 font-medium truncate">{item.title}</span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left Column - Images & Actions */}
          <div className="lg:w-2/3">
            {/* Image Carousel */}
            <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-6">
              {item.images.length > 0 ? (
                <div className="relative">
                  {/* Main Image */}
                  <div className="relative h-96 md:h-[500px] overflow-hidden bg-gray-100">
                    <img
                      src={item.images[currentImageIndex]}
                      alt={`${item.title} - Image ${currentImageIndex + 1}`}
                      className="w-full h-full object-contain"
                    />
                    
                    {/* Navigation Arrows */}
                    {item.images.length > 1 && (
                      <>
                        <button
                          onClick={prevImage}
                          className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white p-3 rounded-full shadow-lg transition-colors"
                        >
                          <FaLeftArrow className="text-gray-800" />
                        </button>
                        <button
                          onClick={nextImage}
                          className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white p-3 rounded-full shadow-lg transition-colors"
                        >
                          <FaArrowRight className="text-gray-800" />
                        </button>
                      </>
                    )}

                    {/* Image Counter */}
                    <div className="absolute bottom-4 right-4 bg-black/60 text-white px-3 py-1 rounded-full text-sm">
                      {currentImageIndex + 1} / {item.images.length}
                    </div>
                  </div>

                  {/* Thumbnails */}
                  {item.images.length > 1 && (
                    <div className="p-4 border-t">
                      <div className="flex space-x-2 overflow-x-auto pb-2">
                        {item.images.map((img, index) => (
                          <button
                            key={index}
                            onClick={() => setCurrentImageIndex(index)}
                            className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 ${
                              index === currentImageIndex
                                ? 'border-blue-500'
                                : 'border-transparent'
                            }`}
                          >
                            <img
                              src={img}
                              alt={`Thumbnail ${index + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-96 flex items-center justify-center bg-gray-100">
                  <div className="text-center">
                    <FaCamera className="text-gray-400 text-5xl mx-auto mb-4" />
                    <p className="text-gray-500">No images available</p>
                  </div>
                </div>
              )}
            </div>

            {/* Item Details */}
            <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">
                    {item.title}
                  </h1>
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                      {getCategoryIcon(item.category)} {item.category}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      item.condition === 'new'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {getConditionLabel(item.condition)}
                    </span>
                    <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
                      <FaMapMarkerAlt className="inline mr-1" />
                      {item.location}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold text-blue-600 mb-2">
                    {formatPrice(item.price)}
                  </div>
                  {item.price < 100000 && (
                    <p className="text-sm text-green-600 font-medium">
                      🔥 Great Deal!
                    </p>
                  )}
                </div>
              </div>

              {/* Stats */}
              <div className="flex items-center space-x-6 text-gray-600 border-t border-b py-4 mb-6">
                <span className="flex items-center">
                  <FaEye className="mr-2" />
                  {item.views} views
                </span>
                <span className="flex items-center">
                  <FaHeart className={`mr-2 ${isLiked ? 'text-red-500' : ''}`} />
                  {item.likes} likes
                </span>
                <span className="flex items-center">
                  <FaCalendar className="mr-2" />
                  Posted {formatDate(item.createdAt)}
                </span>
                {item.updatedAt > item.createdAt && (
                  <span className="text-sm text-gray-500">
                    Updated {formatDate(item.updatedAt)}
                  </span>
                )}
              </div>

              {/* Description */}
              <div className="mb-8">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">Description</h2>
                <div className="prose max-w-none">
                  {item.description.split('\n').map((paragraph, index) => (
                    <p key={index} className="text-gray-700 mb-3">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>

              {/* Specifications if available */}
              {item.specifications && Object.keys(item.specifications).length > 0 && (
                <div className="mb-8">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">Specifications</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Object.entries(item.specifications).map(([key, value]) => (
                      <div key={key} className="bg-gray-50 p-4 rounded-lg">
                        <div className="font-medium text-gray-800 capitalize">
                          {key.replace(/([A-Z])/g, ' $1').trim()}
                        </div>
                        <div className="text-gray-600">{value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Seller Info */}
              <div className="border-t pt-6">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">Seller Information</h2>
                <div className="flex items-center justify-between bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-center">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg mr-4">
                      {item.userName?.[0]?.toUpperCase() || 'S'}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-800">{item.userName || 'Seller'}</h3>
                      <p className="text-sm text-gray-600">Member since {formatDate(item.createdAt)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center text-yellow-500 mb-1">
                      <FaStar />
                      <FaStar />
                      <FaStar />
                      <FaStar />
                      <FaStar className="text-gray-300" />
                      <span className="ml-2 text-gray-700 text-sm">4.2</span>
                    </div>
                    <p className="text-sm text-gray-600">24 successful sales</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Safety Tips */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
              <h3 className="font-bold text-yellow-800 mb-3 flex items-center">
                <FaShieldAlt className="mr-2" />
                Safety Tips
              </h3>
              <ul className="space-y-2 text-yellow-700">
                <li className="flex items-start">
                  <FaCheck className="mr-2 mt-1 flex-shrink-0" />
                  <span>Meet in a safe public place</span>
                </li>
                <li className="flex items-start">
                  <FaCheck className="mr-2 mt-1 flex-shrink-0" />
                  <span>Inspect the item before buying</span>
                </li>
                <li className="flex items-start">
                  <FaCheck className="mr-2 mt-1 flex-shrink-0" />
                  <span>Never pay in advance</span>
                </li>
                <li className="flex items-start">
                  <FaCheck className="mr-2 mt-1 flex-shrink-0" />
                  <span>Avoid wire transfers</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column - Contact & Actions */}
          <div className="lg:w-1/3">
            {/* Contact Card */}
            <div className="bg-white rounded-xl shadow-lg p-6 sticky top-24 mb-6">
              <div className="text-center mb-6">
                <div className="text-4xl font-bold text-blue-600 mb-2">
                  {formatPrice(item.price)}
                </div>
                {item.price > 1000000 && (
                  <p className="text-sm text-gray-600">
                    Price is negotiable
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 mb-6">
                <a
                  href={item.whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center bg-green-600 text-white py-3 px-4 rounded-lg font-semibold hover:bg-green-700 transition-colors"
                >
                  <FaWhatsapp className="mr-2 text-xl" />
                  Chat on WhatsApp
                </a>

                {showPhone ? (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-blue-800 mb-2">
                      {item.contactNumber}
                    </div>
                    <button
                      onClick={() => setShowPhone(false)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      Hide Number
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowPhone(true)}
                    className="flex items-center justify-center bg-blue-600 text-white py-3 px-4 rounded-lg font-semibold hover:bg-blue-700 transition-colors w-full"
                  >
                    <FaPhone className="mr-2" />
                    Show Phone Number
                  </button>
                )}

                <button
                  onClick={handleLike}
                  className={`flex items-center justify-center py-3 px-4 rounded-lg font-semibold transition-colors w-full ${
                    isLiked
                      ? 'bg-red-100 text-red-700 hover:bg-red-200'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <FaHeart className={`mr-2 ${isLiked ? 'text-red-500' : ''}`} />
                  {isLiked ? 'Liked' : 'Save to Favorites'}
                </button>

                <button
                  onClick={handleShare}
                  className="flex items-center justify-center bg-gray-100 text-gray-700 py-3 px-4 rounded-lg font-semibold hover:bg-gray-200 transition-colors w-full"
                >
                  <FaShareAlt className="mr-2" />
                  Share
                </button>
              </div>

              {/* Quick Actions */}
              <div className="border-t pt-6">
                <div className="flex space-x-3">
                  <button
                    onClick={handleSave}
                    className="flex-1 flex items-center justify-center bg-gray-100 text-gray-700 py-2 px-3 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                  >
                    <FaBookmark className="mr-1" />
                    Save
                  </button>
                  <button
                    onClick={() => setReportModal(true)}
                    className="flex-1 flex items-center justify-center bg-gray-100 text-gray-700 py-2 px-3 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                  >
                    <FaFlag className="mr-1" />
                    Report
                  </button>
                </div>
              </div>
            </div>

            {/* Delivery Options */}
            <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
              <h3 className="font-semibold text-gray-800 mb-4 flex items-center">
                <FaShippingFast className="mr-2 text-blue-600" />
                Delivery Options
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="font-medium">Pickup</span>
                  <span className="text-green-600 font-bold">Free</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="font-medium">Within {item.location}</span>
                  <span className="font-bold">₦1,500 - ₦3,000</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="font-medium">Other States</span>
                  <span className="font-bold">₦3,000 - ₦6,000</span>
                </div>
              </div>
            </div>

            {/* Related Items */}
            {relatedItems.length > 0 && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h3 className="font-semibold text-gray-800 mb-4">Related Items</h3>
                <div className="space-y-4">
                  {relatedItems.slice(0, 3).map(related => (
                    <Link
                      key={related.id}
                      to={`/item/${related.id}`}
                      className="flex items-center p-3 border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all"
                    >
                      <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 mr-3">
                        <img
                          src={related.images[0] || 'https://via.placeholder.com/400x300'}
                          alt={related.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-800 truncate">{related.title}</h4>
                        <div className="flex items-center text-sm text-gray-600 mt-1">
                          <FaMapMarkerAlt className="mr-1" />
                          <span className="truncate">{related.location}</span>
                        </div>
                        <div className="font-bold text-blue-600 mt-1">
                          {formatPrice(related.price)}
                        </div>
                      </div>
                    </Link>
                  ))}
                  <Link
                    to={`/?category=${item.category}`}
                    className="block text-center text-blue-600 hover:text-blue-800 font-medium py-2 border border-dashed border-gray-300 rounded-lg hover:border-blue-300"
                  >
                    View More {item.category}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {reportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <div className="mb-6">
              <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center">
                <FaExclamationTriangle className="mr-2 text-yellow-600" />
                Report Item
              </h3>
              <p className="text-gray-600">
                Help us keep the marketplace safe by reporting suspicious items.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason for reporting *
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a reason</option>
                  <option value="fraud">Fraud or scam</option>
                  <option value="prohibited">Prohibited item</option>
                  <option value="wrong_category">Wrong category</option>
                  <option value="spam">Spam or duplicate</option>
                  <option value="misleading">Misleading information</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Additional details (optional)
                </label>
                <textarea
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Please provide more details..."
                />
              </div>
            </div>

            <div className="flex gap-4 mt-6">
              <button
                onClick={() => {
                  setReportModal(false);
                  setReportReason('');
                  setReportDescription('');
                }}
                className="flex-1 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReport}
                className="flex-1 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {shareModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Share This Item</h3>
            <div className="space-y-3">
              <button
                onClick={copyToClipboard}
                className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
              >
                Copy Link
              </button>
              <button
                onClick={() => {
                  window.open(
                    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`,
                    '_blank'
                  );
                }}
                className="w-full py-3 bg-blue-800 text-white rounded-lg hover:bg-blue-900 font-medium"
              >
                Share on Facebook
              </button>
              <button
                onClick={() => {
                  window.open(
                    `https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out this item: ${item?.title}`)}&url=${encodeURIComponent(window.location.href)}`,
                    '_blank'
                  );
                }}
                className="w-full py-3 bg-blue-400 text-white rounded-lg hover:bg-blue-500 font-medium"
              >
                Share on Twitter
              </button>
              <button
                onClick={() => setShareModal(false)}
                className="w-full py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Confirmation Modal */}
      {saveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-6 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FaBookmark className="text-green-600 text-2xl" />
            </div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">Item Saved!</h3>
            <p className="text-gray-600">You can view saved items in your profile.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ItemDetails;
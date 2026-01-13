// Format price with Nigerian Naira symbol
export const formatPrice = (price: number): string => {
  if (price >= 1000000) {
    return `₦${(price / 1000000).toFixed(1)} million`;
  } else if (price >= 100000) {
    return `₦${(price / 1000).toFixed(0)}K`;
  } else if (price >= 1000) {
    return `₦${(price / 1000).toFixed(1)}K`;
  }
  return `₦${price.toLocaleString('en-NG')}`;
};

// Format relative time
export const formatRelativeTime = (date: Date): string => {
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
export const getConditionLabel = (condition: string): string => {
  const conditions: Record<string, string> = {
    'new': 'Brand New',
    'used-like-new': 'Used - Like New',
    'used-good': 'Used - Good',
    'used-fair': 'Used - Fair',
    'used': 'Used'
  };
  return conditions[condition] || 'Used';
};

// Get category icon
export const getCategoryIcon = (category: string): string => {
  const icons: Record<string, string> = {
    'phones': '📱',
    'cars': '🚗',
    'real-estate': '🏠',
    'electronics': '💻',
    'fashion': '👕',
    'services': '🔧',
    'others': '📦'
  };
  return icons[category] || '📦';
};

// Generate WhatsApp link
export const generateWhatsAppLink = (phone: string, message: string): string => {
  const formattedPhone = phone.startsWith('0') ? `234${phone.slice(1)}` : phone;
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
};

// Truncate text
export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
};
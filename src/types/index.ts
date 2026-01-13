export interface User {
  id: string;
  email: string;
  phone?: string;
  displayName?: string;
  createdAt: Date;
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: 'new' | 'used';
  location: string;
  images: string[];
  contactNumber: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export type Category = 
  | 'phones'
  | 'cars'
  | 'real-estate'
  | 'electronics'
  | 'fashion'
  | 'services'
  | 'others';

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT - Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara'
] as const;


export interface ItemDetails {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: ItemCondition;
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
  status: ItemStatus;
  whatsappLink: string;
  specifications?: Record<string, string>;
}

export type ItemCondition = 
  | 'new'
  | 'used'
  | 'used-like-new'
  | 'used-good'
  | 'used-fair';

export type ItemStatus = 
  | 'active'
  | 'pending'
  | 'sold'
  | 'expired';

export interface RelatedItem {
  id: string;
  title: string;
  price: number;
  category: string;
  location: string;
  images: string[];
  condition: string;
  views: number;
}

export interface UploadedImage {
  url: string;
  file: File;
  isUploading: boolean;
  progress: number;
}

export interface ListingFormData {
  title: string;
  description: string;
  price: string;
  category: string;
  condition: string;
  location: string;
  contactNumber: string;
  images: string[];
}

export const CATEGORIES = [
  { id: 'phones', name: 'Phones & Tablets', icon: '📱' },
  { id: 'cars', name: 'Cars & Vehicles', icon: '🚗' },
  { id: 'real-estate', name: 'Real Estate', icon: '🏠' },
  { id: 'electronics', name: 'Electronics', icon: '💻' },
  { id: 'fashion', name: 'Fashion & Clothing', icon: '👕' },
  { id: 'services', name: 'Services', icon: '🔧' },
  { id: 'others', name: 'Others', icon: '📦' },
] as const;

export const CONDITIONS = [
  { id: 'new', name: 'Brand New', description: 'Never used, original packaging' },
  { id: 'used-like-new', name: 'Used - Like New', description: 'Used but looks and works like new' },
  { id: 'used-good', name: 'Used - Good', description: 'Used with minor signs of wear' },
  { id: 'used-fair', name: 'Used - Fair', description: 'Used with visible wear but works well' },
] as const;
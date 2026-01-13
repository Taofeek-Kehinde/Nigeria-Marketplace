import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaUpload, FaCamera, FaTrash, FaImage, FaTag, FaMapMarkerAlt, FaPhone, FaWhatsapp, FaDollarSign, FaInfoCircle } from 'react-icons/fa';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase/config';
import { auth } from '../firebase/config';
import { NIGERIAN_STATES } from '../types';

// Cloudinary configuration
const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

// Categories
const CATEGORIES = [
  { id: 'phones', name: 'Phones & Tablets' },
  { id: 'cars', name: 'Cars & Vehicles' },
  { id: 'real-estate', name: 'Real Estate' },
  { id: 'electronics', name: 'Electronics' },
  { id: 'fashion', name: 'Fashion & Clothing' },
  { id: 'services', name: 'Services' },
  { id: 'others', name: 'Others' },
];

// Conditions
const CONDITIONS = [
  { id: 'new', name: 'Brand New', description: 'Never used, original packaging' },
  { id: 'used', name: 'Used - Like New', description: 'Used but looks and works like new' },
  { id: 'used-good', name: 'Used - Good', description: 'Used with minor signs of wear' },
  { id: 'used-fair', name: 'Used - Fair', description: 'Used with visible wear but works well' },
];

const Upload: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadMethod, setUploadMethod] = useState<'cloudinary' | 'firebase'>('cloudinary');

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    category: 'phones',
    condition: 'new',
    location: '',
    contactNumber: '',
  });

  // Images state
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState<string[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  // Errors state
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  // Handle image selection
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newFiles = Array.from(files);
    
    // Check total images count
    if (images.length + newFiles.length > 10) {
      setErrors(prev => ({ 
        ...prev, 
        images: 'Maximum 10 images allowed' 
      }));
      return;
    }

    // Validate file types and sizes
    const validFiles: File[] = [];
    const invalidFiles: string[] = [];

    newFiles.forEach(file => {
      if (!file.type.startsWith('image/')) {
        invalidFiles.push(`${file.name} - Not an image`);
      } else if (file.size > 5 * 1024 * 1024) { // 5MB limit
        invalidFiles.push(`${file.name} - File too large (max 5MB)`);
      } else {
        validFiles.push(file);
      }
    });

    if (invalidFiles.length > 0) {
      setErrors(prev => ({ 
        ...prev, 
        images: invalidFiles.join(', ') 
      }));
    }

    if (validFiles.length > 0) {
      setImageFiles(prev => [...prev, ...validFiles]);
      
      // Create preview URLs
      validFiles.forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const result = e.target?.result as string;
          setUploadingImages(prev => [...prev, result]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  // Upload images to Cloudinary
  const uploadToCloudinary = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      formData.append('cloud_name', CLOUDINARY_CLOUD_NAME);

      const xhr = new XMLHttpRequest();
      
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const progress = Math.round((event.loaded * 100) / event.total);
          setUploadProgress(prev => (prev + progress) / 2);
        }
      });

      xhr.addEventListener('load', () => {
        if (xhr.status === 200) {
          const response = JSON.parse(xhr.responseText);
          resolve(response.secure_url);
        } else {
          reject(new Error('Upload failed'));
        }
      });

      xhr.addEventListener('error', () => reject(new Error('Upload failed')));
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`);
      xhr.send(formData);
    });
  };

  // Upload images to Firebase Storage
  const uploadToFirebase = async (file: File): Promise<string> => {
    const user = auth.currentUser;
    if (!user) throw new Error('User not authenticated');

    const timestamp = Date.now();
    const filename = `${user.uid}_${timestamp}_${file.name}`;
    const storageRef = ref(storage, `listings/${filename}`);

    // Upload file
    const snapshot = await uploadBytes(storageRef, file);
    
    // Get download URL
    const downloadURL = await getDownloadURL(snapshot.ref);
    return downloadURL;
  };

  // Upload all images
  const uploadImages = async (): Promise<string[]> => {
    const uploadedUrls: string[] = [];

    for (let i = 0; i < imageFiles.length; i++) {
      try {
        let url: string;
        
        if (uploadMethod === 'cloudinary') {
          url = await uploadToCloudinary(imageFiles[i]);
        } else {
          url = await uploadToFirebase(imageFiles[i]);
        }
        
        uploadedUrls.push(url);
        
        // Update progress
        const progress = ((i + 1) / imageFiles.length) * 100;
        setUploadProgress(progress);
        
        // Update preview
        setImages(prev => [...prev, url]);
        setUploadingImages(prev => prev.slice(1));
        
      } catch (error) {
        console.error('Failed to upload image:', error);
        throw new Error(`Failed to upload image ${i + 1}`);
      }
    }
    
    return uploadedUrls;
  };

  // Remove image
  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    setImageFiles(prev => prev.filter((_, i) => i !== index));
    setUploadingImages([]); // Clear uploading previews
    setErrors(prev => ({ ...prev, images: '' }));
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    } else if (formData.title.length < 5) {
      newErrors.title = 'Title must be at least 5 characters';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    } else if (formData.description.length < 20) {
      newErrors.description = 'Description must be at least 20 characters';
    }

    if (!formData.price) {
      newErrors.price = 'Price is required';
    } else if (parseFloat(formData.price) <= 0) {
      newErrors.price = 'Price must be greater than 0';
    }

    if (!formData.location) {
      newErrors.location = 'Location is required';
    }

    if (!formData.contactNumber) {
      newErrors.contactNumber = 'Phone number is required';
    } else if (!/^[0-9]{11}$/.test(formData.contactNumber)) {
      newErrors.contactNumber = 'Enter a valid 11-digit phone number';
    }

    if (imageFiles.length === 0) {
      newErrors.images = 'At least one image is required';
    } else if (imageFiles.length > 10) {
      newErrors.images = 'Maximum 10 images allowed';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      setErrors({ general: 'Please sign in to post items' });
      navigate('/login');
      return;
    }

    setLoading(true);
    setUploadProgress(0);

    try {
      // Upload images
      const imageUrls = await uploadImages();

      // Prepare listing data
      const listingData = {
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        category: formData.category,
        condition: formData.condition,
        location: formData.location,
        contactNumber: formData.contactNumber,
        images: imageUrls,
        userId: user.uid,
        userEmail: user.email,
        userName: user.displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        views: 0,
        likes: 0,
        status: 'active',
        whatsappLink: `https://wa.me/${formData.contactNumber}?text=I'm interested in your item: ${formData.title}`
      };

      // Save to Firestore
      const docRef = await addDoc(collection(db, 'listings'), listingData);

      // Success! Show success message and redirect
      alert('Item posted successfully!');
      navigate(`/item/${docRef.id}`);
      
    } catch (error: any) {
      console.error('Error posting item:', error);
      setErrors({
        general: error.message || 'Failed to post item. Please try again.'
      });
    } finally {
      setLoading(false);
      setUploadProgress(0);
    }
  };

  // Trigger file input
  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  // Format price with commas
  const formatPrice = (value: string) => {
    const num = parseFloat(value.replace(/,/g, ''));
    if (isNaN(num)) return value;
    return num.toLocaleString('en-NG');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-gray-100 py-8">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-2">
            Sell Your Item
          </h1>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Reach thousands of buyers across Nigeria. Fill in the details below to post your item.
          </p>
        </div>

        <div className="max-w-4xl mx-auto">
          {/* Upload Progress */}
          {loading && (
            <div className="mb-6 bg-white rounded-xl shadow p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-700">Uploading Images...</h3>
                <span className="text-blue-600 font-bold">{Math.round(uploadProgress)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Please wait while we upload your images...
              </p>
            </div>
          )}

          {/* Upload Method Toggle */}
          <div className="mb-6 bg-white rounded-xl shadow p-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload Method
            </label>
            <div className="flex space-x-4">
              <button
                type="button"
                onClick={() => setUploadMethod('cloudinary')}
                className={`flex-1 py-2 px-4 rounded-lg border ${
                  uploadMethod === 'cloudinary'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Cloudinary (Recommended)
              </button>
              <button
                type="button"
                onClick={() => setUploadMethod('firebase')}
                className={`flex-1 py-2 px-4 rounded-lg border ${
                  uploadMethod === 'firebase'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                Firebase Storage
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Image Upload Section */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <FaImage className="mr-2 text-blue-600" />
                Upload Images
                <span className="ml-2 text-sm font-normal text-gray-500">
                  (Max 10 images, 5MB each)
                </span>
              </h2>

              {/* Image Preview Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-6">
                {/* Upload Button */}
                <button
                  type="button"
                  onClick={triggerFileInput}
                  disabled={loading || images.length >= 10}
                  className="h-40 border-2 border-dashed border-gray-300 rounded-xl flex flex-col items-center justify-center hover:border-blue-500 hover:bg-blue-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FaCamera className="text-3xl text-gray-400 mb-2" />
                  <span className="text-sm text-gray-600">Add Photos</span>
                  <span className="text-xs text-gray-500 mt-1">
                    {images.length}/10
                  </span>
                </button>

                {/* Hidden file input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageSelect}
                  className="hidden"
                  disabled={loading || images.length >= 10}
                />

                {/* Uploading Previews */}
                {uploadingImages.map((url, index) => (
                  <div key={`uploading-${index}`} className="relative h-40 rounded-xl overflow-hidden border border-gray-200">
                    <div className="absolute inset-0 bg-gray-200 animate-pulse flex items-center justify-center">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        <span className="text-xs text-gray-600">Uploading...</span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Uploaded Images */}
                {images.map((url, index) => (
                  <div key={index} className="relative h-40 rounded-xl overflow-hidden group">
                    <img
                      src={url}
                      alt={`Preview ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-opacity">
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                      >
                        <FaTrash size={14} />
                      </button>
                    </div>
                    <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                      {index + 1}
                    </div>
                  </div>
                ))}
              </div>

              {errors.images && (
                <p className="text-red-600 text-sm mt-2">{errors.images}</p>
              )}
            </div>

            {/* Item Details Section */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center">
                <FaInfoCircle className="mr-2 text-blue-600" />
                Item Details
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Title */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Title *
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.title ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="e.g., iPhone 13 Pro Max 256GB - Brand New"
                    maxLength={100}
                  />
                  <div className="flex justify-between mt-1">
                    {errors.title ? (
                      <span className="text-red-600 text-sm">{errors.title}</span>
                    ) : (
                      <span className="text-gray-500 text-sm">
                        Be specific and include key details
                      </span>
                    )}
                    <span className="text-gray-500 text-sm">
                      {formData.title.length}/100
                    </span>
                  </div>
                </div>

                {/* Description */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description *
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={4}
                    className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.description ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="Describe your item in detail. Include condition, specifications, reason for selling, etc."
                    maxLength={2000}
                  />
                  <div className="flex justify-between mt-1">
                    {errors.description ? (
                      <span className="text-red-600 text-sm">{errors.description}</span>
                    ) : (
                      <span className="text-gray-500 text-sm">
                        Include all important details about your item
                      </span>
                    )}
                    <span className="text-gray-500 text-sm">
                      {formData.description.length}/2000
                    </span>
                  </div>
                </div>

                {/* Price */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                    <FaDollarSign className="mr-1 text-green-600" />
                    Price (₦) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-3 text-gray-500">₦</span>
                    <input
                      type="text"
                      name="price"
                      value={formatPrice(formData.price)}
                      onChange={(e) => {
                        const value = e.target.value.replace(/,/g, '');
                        if (/^\d*\.?\d*$/.test(value)) {
                          handleInputChange({ ...e, target: { ...e.target, value } });
                        }
                      }}
                      className={`w-full pl-8 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                        errors.price ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="e.g., 750,000"
                    />
                  </div>
                  {errors.price && (
                    <span className="text-red-600 text-sm mt-1">{errors.price}</span>
                  )}
                </div>

                {/* Category */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                    <FaTag className="mr-1 text-purple-600" />
                    Category *
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Condition */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Condition *
                  </label>
                  <select
                    name="condition"
                    value={formData.condition}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {CONDITIONS.map(cond => (
                      <option key={cond.id} value={cond.id}>
                        {cond.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-gray-500 text-sm mt-1">
                    {CONDITIONS.find(c => c.id === formData.condition)?.description}
                  </p>
                </div>

                {/* Location */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                    <FaMapMarkerAlt className="mr-1 text-red-600" />
                    Location (State) *
                  </label>
                  <select
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.location ? 'border-red-500' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Select State</option>
                    {NIGERIAN_STATES.map(state => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                  {errors.location && (
                    <span className="text-red-600 text-sm mt-1">{errors.location}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Contact Information Section */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center">
                <FaPhone className="mr-2 text-green-600" />
                Contact Information
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Phone Number */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                    <FaPhone className="mr-1 text-green-600" />
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    name="contactNumber"
                    value={formData.contactNumber}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.contactNumber ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="e.g., 08012345678"
                  />
                  {errors.contactNumber && (
                    <span className="text-red-600 text-sm mt-1">{errors.contactNumber}</span>
                  )}
                </div>

                {/* WhatsApp */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center">
                    <FaWhatsapp className="mr-1 text-green-600" />
                    WhatsApp Enabled
                  </label>
                  <div className="flex items-center p-3 bg-green-50 border border-green-200 rounded-lg">
                    <FaWhatsapp className="text-green-600 mr-3 text-xl" />
                    <div>
                      <p className="font-medium text-gray-800">Buyers can contact you via WhatsApp</p>
                      <p className="text-sm text-gray-600">
                        Using the phone number: {formData.contactNumber || 'Not set'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tips Section */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
              <h3 className="font-bold text-blue-800 mb-3 flex items-center">
                <FaInfoCircle className="mr-2" />
                Tips for Successful Posting
              </h3>
              <ul className="space-y-2 text-blue-700">
                <li className="flex items-start">
                  <span className="mr-2">•</span>
                  <span>Use clear, well-lit photos from different angles</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2">•</span>
                  <span>Be honest about the item's condition</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2">•</span>
                  <span>Set a reasonable price (check similar items)</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2">•</span>
                  <span>Include all relevant details in the description</span>
                </li>
                <li className="flex items-start">
                  <span className="mr-2">•</span>
                  <span>Be responsive to buyer inquiries</span>
                </li>
              </ul>
            </div>

            {/* Error Message */}
            {errors.general && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {errors.general}
              </div>
            )}

            {/* Submit Button */}
            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="flex-1 py-4 px-6 border border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-4 px-6 bg-gradient-to-r from-blue-600 to-green-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-green-700 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin h-5 w-5 mr-3 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Posting Item...
                  </span>
                ) : (
                  <span className="flex items-center justify-center">
                    <FaUpload className="mr-2" />
                    Post Item Now
                  </span>
                )}
              </button>
            </div>

            {/* Disclaimer */}
            <div className="text-center text-sm text-gray-500 pt-4 border-t">
              <p>
                By posting this item, you agree to our{' '}
                <a href="#" className="text-blue-600 hover:text-blue-800">
                  Terms of Service
                </a>{' '}
                and confirm that this item complies with our{' '}
                <a href="#" className="text-blue-600 hover:text-blue-800">
                  Community Guidelines
                </a>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Upload;
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FaUser, FaEnvelope, FaPhone, FaMapMarkerAlt, 
  FaCamera, FaSave, FaArrowLeft, FaKey, FaGlobe, 
  FaFacebook, FaTwitter, FaInstagram, FaLinkedin,
  FaSpinner, FaTimes
} from 'react-icons/fa';
import {
  getAuth, updateProfile, updateEmail,
  updatePassword, EmailAuthProvider, reauthenticateWithCredential
} from 'firebase/auth';
import { updateDoc, doc, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase/config';

const EditProfile: React.FC = () => {
  const navigate = useNavigate();
  const auth = getAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  
  // User data states
  const [user, setUser] = useState({
    displayName: '',
    email: '',
    phoneNumber: '',
    photoURL: '',
    location: '',
    bio: '',
    website: '',
    socialMedia: {
      facebook: '',
      twitter: '',
      instagram: '',
      linkedin: ''
    }
  });

  // Fetch user data
  useEffect(() => {
    const fetchUserData = async () => {
      setLoading(true);
      try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          navigate('/login');
          return;
        }

        // Fetch user data from Firestore
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        
        if (userDoc.exists()) {
          const userData = userDoc.data();
          setUser({
            displayName: currentUser.displayName || userData.displayName || '',
            email: currentUser.email || userData.email || '',
            phoneNumber: currentUser.phoneNumber || userData.phoneNumber || userData.phone || '',
            photoURL: currentUser.photoURL || userData.photoURL || '',
            location: userData.location || '',
            bio: userData.bio || '',
            website: userData.website || '',
            socialMedia: {
              facebook: userData.socialMedia?.facebook || '',
              twitter: userData.socialMedia?.twitter || '',
              instagram: userData.socialMedia?.instagram || '',
              linkedin: userData.socialMedia?.linkedin || ''
            }
          });
          setImagePreview(currentUser.photoURL || '');
        } else {
          // If no document exists, use auth data
          setUser({
            displayName: currentUser.displayName || '',
            email: currentUser.email || '',
            phoneNumber: currentUser.phoneNumber || '',
            photoURL: currentUser.photoURL || '',
            location: '',
            bio: '',
            website: '',
            socialMedia: {
              facebook: '',
              twitter: '',
              instagram: '',
              linkedin: ''
            }
          });
          setImagePreview(currentUser.photoURL || '');
        }
      } catch (error: any) {
        console.error('Error fetching user data:', error);

        if (error.code === 'permission-denied') {
          setError('You do not have permission to access this data. Please check your authentication.');
        } else if (error.code === 'unavailable') {
          setError('Service is temporarily unavailable. Please try again later.');
        } else if (error.code === 'not-found') {
          setError('Profile data not found. This might be your first time setting up your profile.');
        } else if (error.message?.includes('Missing environment variable')) {
          setError('Configuration error: Firebase is not properly configured. Please check your environment variables.');
        } else {
          setError(`Failed to load profile data: ${error.message || 'Unknown error'}`);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [navigate, auth]);

  // Handle file selection for profile picture
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file type and size
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) { // 5MB limit
      setError('Image size should be less than 5MB');
      return;
    }

    setSelectedFile(file);
    
    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Upload image to Firebase Storage
  const uploadImageToStorage = async (file: File): Promise<string> => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('User not authenticated');

    const fileExtension = file.name.split('.').pop();
    const fileName = `profile-${currentUser.uid}-${Date.now()}.${fileExtension}`;
    const storageRef = ref(storage, `profile-images/${fileName}`);

    setUploading(true);
    try {
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      return downloadURL;
    } finally {
      setUploading(false);
    }
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        navigate('/login');
        return;
      }

      let photoURL = user.photoURL;

      // Upload new image if selected
      if (selectedFile) {
        photoURL = await uploadImageToStorage(selectedFile);
      }

      // Update authentication profile
      const updates = [];
      
      if (user.displayName !== currentUser.displayName) {
        updates.push(updateProfile(currentUser, { 
          displayName: user.displayName,
          photoURL: photoURL 
        }));
      } else if (photoURL !== currentUser.photoURL) {
        updates.push(updateProfile(currentUser, { photoURL }));
      }

      if (user.email !== currentUser.email) {
        updates.push(updateEmail(currentUser, user.email));
      }

      // Execute all auth updates
      await Promise.all(updates);

      // Update Firestore user document
      const userDoc = doc(db, 'users', currentUser.uid);
      await updateDoc(userDoc, {
        displayName: user.displayName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        phone: user.phoneNumber, // Keep for backward compatibility
        photoURL: photoURL,
        location: user.location,
        bio: user.bio,
        website: user.website,
        socialMedia: user.socialMedia,
        updatedAt: new Date()
      });

      setSuccess('Profile updated successfully!');
      setSelectedFile(null); // Clear selected file after upload
      
      // Refresh user data
      await currentUser.reload();
      
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);

    } catch (error: any) {
      console.error('Error updating profile:', error);
      
      if (error.code === 'auth/requires-recent-login') {
        setError('Please re-login to change your email');
      } else if (error.code === 'auth/email-already-in-use') {
        setError('Email is already in use');
      } else if (error.code === 'auth/invalid-email') {
        setError('Invalid email address');
      } else if (error.code === 'auth/weak-password') {
        setError('Password is too weak');
      } else {
        setError(error.message || 'Failed to update profile');
      }
    } finally {
      setSaving(false);
    }
  };

  // Handle password change
  const handlePasswordChange = async () => {
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const user = auth.currentUser;
      if (!user || !user.email) {
        setError('User not found');
        return;
      }

      // Reauthenticate user
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);

      // Update password
      await updatePassword(user, newPassword);

      setSuccess('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
    } catch (error: any) {
      console.error('Error updating password:', error);
      
      if (error.code === 'auth/wrong-password') {
        setError('Current password is incorrect');
      } else if (error.code === 'auth/weak-password') {
        setError('New password is too weak');
      } else if (error.code === 'auth/requires-recent-login') {
        setError('Please re-login to change password');
      } else {
        setError(error.message || 'Failed to update password');
      }
    } finally {
      setSaving(false);
    }
  };

  // Remove profile picture
  const handleRemovePhoto = () => {
    setImagePreview('');
    setSelectedFile(null);
    setUser(prev => ({ ...prev, photoURL: '' }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading profile...</p>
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
              <h1 className="text-3xl font-bold mb-2">Edit Profile</h1>
              <p className="text-blue-100">
                Update your personal information and preferences
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <Link
                to="/dashboard"
                className="bg-white text-blue-600 px-6 py-3 rounded-full font-semibold hover:bg-gray-100 transition-colors flex items-center"
              >
                <FaArrowLeft className="mr-2" />
                Back to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Success/Error Messages */}
          {success && (
            <div className="mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
              {success}
            </div>
          )}
          
          {error && (
            <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Profile Picture Section */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-6">Profile Picture</h2>
              
              <div className="flex flex-col md:flex-row items-center gap-8">
                <div className="relative">
                  <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-lg bg-gradient-to-br from-blue-400 to-blue-600">
                    {imagePreview ? (
                      <img
                        src={imagePreview}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <FaUser className="text-white text-5xl" />
                      </div>
                    )}
                    {uploading && (
                      <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                        <FaSpinner className="animate-spin text-white text-2xl" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex gap-2 mt-4">
                    <label className="cursor-pointer bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center">
                      <FaCamera className="mr-2" />
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileSelect}
                        className="hidden"
                        disabled={uploading}
                      />
                    </label>
                    
                    {imagePreview && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors flex items-center"
                        disabled={uploading}
                      >
                        <FaTimes className="mr-2" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="flex-1">
                  <p className="text-gray-600 mb-4">
                    Upload a clear photo of yourself. This helps build trust with other users.
                    <br />
                    <span className="text-sm text-gray-500">
                      Max file size: 5MB • Supported formats: JPG, PNG, GIF
                    </span>
                  </p>
                  {selectedFile && (
                    <p className="text-sm text-green-600">
                      New image selected: {selectedFile.name}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Basic Information */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-6">Basic Information</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaUser className="inline mr-2" />
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={user.displayName}
                    onChange={(e) => setUser({ ...user, displayName: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter your full name"
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaEnvelope className="inline mr-2" />
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={user.email}
                    onChange={(e) => setUser({ ...user, email: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter your email"
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaPhone className="inline mr-2" />
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={user.phoneNumber}
                    onChange={(e) => setUser({ ...user, phoneNumber: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g., 08012345678"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaMapMarkerAlt className="inline mr-2" />
                    Location
                  </label>
                  <input
                    type="text"
                    value={user.location}
                    onChange={(e) => setUser({ ...user, location: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g., Lagos, Nigeria"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-gray-700 mb-2">Bio</label>
                  <textarea
                    value={user.bio}
                    onChange={(e) => setUser({ ...user, bio: e.target.value })}
                    rows={4}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Tell us about yourself..."
                    maxLength={500}
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    {user.bio.length}/500 characters
                  </p>
                </div>
              </div>
            </div>

            {/* Social Media Links */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-6">Social Media Links</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaGlobe className="inline mr-2" />
                    Website
                  </label>
                  <input
                    type="url"
                    value={user.website}
                    onChange={(e) => setUser({ ...user, website: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="https://example.com"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaFacebook className="inline mr-2 text-blue-600" />
                    Facebook
                  </label>
                  <input
                    type="url"
                    value={user.socialMedia.facebook}
                    onChange={(e) => setUser({
                      ...user,
                      socialMedia: { ...user.socialMedia, facebook: e.target.value }
                    })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="https://facebook.com/username"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaTwitter className="inline mr-2 text-blue-400" />
                    Twitter
                  </label>
                  <input
                    type="url"
                    value={user.socialMedia.twitter}
                    onChange={(e) => setUser({
                      ...user,
                      socialMedia: { ...user.socialMedia, twitter: e.target.value }
                    })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="https://twitter.com/username"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaInstagram className="inline mr-2 text-pink-600" />
                    Instagram
                  </label>
                  <input
                    type="url"
                    value={user.socialMedia.instagram}
                    onChange={(e) => setUser({
                      ...user,
                      socialMedia: { ...user.socialMedia, instagram: e.target.value }
                    })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="https://instagram.com/username"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    <FaLinkedin className="inline mr-2 text-blue-700" />
                    LinkedIn
                  </label>
                  <input
                    type="url"
                    value={user.socialMedia.linkedin}
                    onChange={(e) => setUser({
                      ...user,
                      socialMedia: { ...user.socialMedia, linkedin: e.target.value }
                    })}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="https://linkedin.com/in/username"
                  />
                </div>
              </div>
            </div>

            {/* Password Change Section */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-800">Password & Security</h2>
                <button
                  type="button"
                  onClick={() => setShowPasswordForm(!showPasswordForm)}
                  className="text-blue-600 hover:text-blue-800 font-medium flex items-center"
                >
                  <FaKey className="mr-2" />
                  {showPasswordForm ? 'Cancel' : 'Change Password'}
                </button>
              </div>

              {showPasswordForm && (
                <div className="space-y-4 border-t pt-6">
                  <div>
                    <label className="block text-gray-700 mb-2">Current Password</label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Enter current password"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-gray-700 mb-2">New Password</label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="Enter new password"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-2">Confirm New Password</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="Confirm new password"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handlePasswordChange}
                    disabled={saving}
                    className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? 'Updating Password...' : 'Update Password'}
                  </button>
                </div>
              )}
            </div>

            {/* Save Button */}
            <div className="flex justify-end gap-4">
              <Link
                to="/dashboard"
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving || uploading ? (
                  <>
                    <FaSpinner className="animate-spin mr-2" />
                    {uploading ? 'Uploading Image...' : 'Saving Changes...'}
                  </>
                ) : (
                  <>
                    <FaSave className="mr-2" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Profile Preview */}
          <div className="mt-12 bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-6">Profile Preview</h2>
            
            <div className="flex flex-col md:flex-row items-center gap-6 p-6 border-2 border-dashed border-gray-200 rounded-lg">
              <div className="w-24 h-24 rounded-full overflow-hidden">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Profile Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                    <FaUser className="text-white text-3xl" />
                  </div>
                )}
              </div>
              
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-gray-800 mb-2">
                  {user.displayName || 'Your Name'}
                </h3>
                {user.bio && (
                  <p className="text-gray-600 mb-3">
                    {user.bio.length > 100 ? `${user.bio.substring(0, 100)}...` : user.bio}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  {user.location && (
                    <span className="flex items-center text-gray-500 text-sm">
                      <FaMapMarkerAlt className="mr-1" />
                      {user.location}
                    </span>
                  )}
                  {user.phoneNumber && (
                    <span className="flex items-center text-gray-500 text-sm">
                      <FaPhone className="mr-1" />
                      {user.phoneNumber}
                    </span>
                  )}
                  {user.email && (
                    <span className="flex items-center text-gray-500 text-sm">
                      <FaEnvelope className="mr-1" />
                      {user.email}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EditProfile;
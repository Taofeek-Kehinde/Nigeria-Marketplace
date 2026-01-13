import React, { useState, useEffect } from 'react';
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from 'firebase/auth';
import { auth } from '../firebase/config';
import { FaPhone, FaSpinner, FaCheck } from 'react-icons/fa';

interface PhoneAuthProps {
  onSuccess: (phoneNumber: string) => void;
  onError: (error: string) => void;
}

const PhoneAuth: React.FC<PhoneAuthProps> = ({ onSuccess, onError }) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Initialize reCAPTCHA
  useEffect(() => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
        callback: () => {
          // reCAPTCHA solved, allow sendSMS
        },
      });
    }

    return () => {
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = undefined;
      }
    };
  }, []);

  // Countdown timer
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // Format phone number
  const formatPhoneNumber = (value: string) => {
    // Remove all non-digits
    const cleaned = value.replace(/\D/g, '');
    
    // Format: 080 1234 5678
    if (cleaned.length <= 3) {
      return cleaned;
    } else if (cleaned.length <= 7) {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3)}`;
    } else if (cleaned.length <= 11) {
      return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 7)} ${cleaned.slice(7)}`;
    }
    return `${cleaned.slice(0, 3)} ${cleaned.slice(3, 7)} ${cleaned.slice(7, 11)}`;
  };

  const handlePhoneNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneNumber(e.target.value);
    setPhoneNumber(formatted);
  };

  // Send SMS verification
  const sendVerificationCode = async () => {
    if (!phoneNumber.trim()) {
      onError('Please enter a phone number');
      return;
    }

    // Format phone number for Firebase (add +234 for Nigeria)
    const formattedPhone = phoneNumber.startsWith('0') 
      ? `+234${phoneNumber.slice(1)}` 
      : phoneNumber;

    try {
      setLoading(true);
      
      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
          size: 'invisible',
          callback: () => {
            // reCAPTCHA solved
          },
        });
      }

      const confirmation = await signInWithPhoneNumber(
        auth,
        formattedPhone,
        window.recaptchaVerifier
      );

      setConfirmationResult(confirmation);
      setCountdown(60); // 60 seconds countdown
      onSuccess('Verification code sent to your phone');
    } catch (error: any) {
      console.error('Error sending code:', error);
      onError(handlePhoneError(error.code));
    } finally {
      setLoading(false);
    }
  };

  // Verify SMS code
  const verifyCode = async () => {
    if (!verificationCode.trim()) {
      onError('Please enter the verification code');
      return;
    }

    if (!confirmationResult) {
      onError('No verification session found');
      return;
    }

    try {
      setVerifying(true);
      await confirmationResult.confirm(verificationCode);
      // Phone verification successful
      // User is now signed in
      onSuccess('Phone number verified successfully');
    } catch (error: any) {
      console.error('Error verifying code:', error);
      onError('Invalid verification code. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  // Resend verification code
  const resendCode = async () => {
    if (countdown > 0) {
      onError(`Please wait ${countdown} seconds before resending`);
      return;
    }
    
    await sendVerificationCode();
  };

  // Handle phone auth errors
  const handlePhoneError = (errorCode: string): string => {
    switch (errorCode) {
      case 'auth/invalid-phone-number':
        return 'Invalid phone number format. Use 08012345678';
      case 'auth/missing-phone-number':
        return 'Please enter a phone number';
      case 'auth/quota-exceeded':
        return 'SMS quota exceeded. Please try again later';
      case 'auth/user-disabled':
        return 'This phone number has been disabled';
      case 'auth/operation-not-allowed':
        return 'Phone authentication is not enabled';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please try again later';
      default:
        return 'Failed to send verification code';
    }
  };

  return (
    <div className="space-y-4">
      {/* reCAPTCHA container */}
      <div id="recaptcha-container"></div>

      {/* Phone Number Input */}
      {!confirmationResult ? (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Phone Number *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-500">+234</span>
              </div>
              <input
                type="tel"
                value={phoneNumber}
                onChange={handlePhoneNumberChange}
                placeholder="801 234 5678"
                className="pl-14 pr-4 py-3 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                maxLength={14} // 3 + 4 + 4 + spaces
              />
            </div>
            <p className="text-sm text-gray-500 mt-1">
              Enter your Nigerian phone number starting with 080, 081, 070, etc.
            </p>
          </div>

          <button
            onClick={sendVerificationCode}
            disabled={loading || phoneNumber.length < 11}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {loading ? (
              <>
                <FaSpinner className="animate-spin mr-2" />
                Sending Code...
              </>
            ) : (
              <>
                <FaPhone className="mr-2" />
                Send Verification Code
              </>
            )}
          </button>
        </div>
      ) : (
        /* Verification Code Input */
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Verification Code *
            </label>
            <input
              type="text"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 6-digit code"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              maxLength={6}
            />
            <p className="text-sm text-gray-500 mt-1">
              Enter the 6-digit code sent to {phoneNumber}
            </p>
          </div>

          <div className="space-y-3">
            <button
              onClick={verifyCode}
              disabled={verifying || verificationCode.length !== 6}
              className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {verifying ? (
                <>
                  <FaSpinner className="animate-spin mr-2" />
                  Verifying...
                </>
              ) : (
                <>
                  <FaCheck className="mr-2" />
                  Verify Code
                </>
              )}
            </button>

            <button
              onClick={resendCode}
              disabled={countdown > 0}
              className="w-full py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {countdown > 0 ? `Resend Code (${countdown}s)` : 'Resend Code'}
            </button>

            <button
              onClick={() => {
                setConfirmationResult(null);
                setVerificationCode('');
                setCountdown(0);
              }}
              className="w-full py-3 text-blue-600 hover:text-blue-800 font-medium"
            >
              Use different phone number
            </button>
          </div>
        </div>
      )}

      {/* Terms */}
      <div className="text-center text-xs text-gray-500 pt-4 border-t">
        <p>
          By continuing, you agree to receive SMS for verification.
          Message and data rates may apply.
        </p>
      </div>
    </div>
  );
};

// Add to global window object
declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

export default PhoneAuth;
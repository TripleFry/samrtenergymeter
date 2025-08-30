import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Zap, Mail, CheckCircle, AlertCircle, ArrowLeft } from 'lucide-react';
import zxcvbn from 'zxcvbn';
import { apiClient } from '../services/apiClient';

// Validation schema
const registrationSchema = z.object({
  name: z.string().trim().optional(),
  email: z.string().email('Please enter a valid email address'),
  password: z.string()
    .min(12, 'Password must be at least 12 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/\d/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
  confirmPassword: z.string(),
  terms: z.boolean().refine(val => val === true, 'You must accept the terms and conditions')
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"]
});

type RegistrationFormData = z.infer<typeof registrationSchema>;

interface RegistrationPageProps {
  onSuccess?: () => void;
  onBackToLogin?: () => void;
}

export default function RegistrationPage({ onSuccess, onBackToLogin }: RegistrationPageProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationStep, setRegistrationStep] = useState<'form' | 'verification'>('form');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isValid },
    setError,
    clearErrors
  } = useForm<RegistrationFormData>({
    resolver: zodResolver(registrationSchema),
    mode: 'onBlur'
  });

  const password = watch('password');
  const email = watch('email');

  // Password strength analysis
  useEffect(() => {
    if (password && password.length > 0) {
      const result = zxcvbn(password);
      setPasswordStrength(result);
    } else {
      setPasswordStrength(null);
    }
  }, [password]);

  // Resend countdown timer
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  const getPasswordStrengthColor = (score: number) => {
    switch (score) {
      case 0: return 'bg-red-500';
      case 1: return 'bg-red-400';
      case 2: return 'bg-yellow-500';
      case 3: return 'bg-lime-500';
      case 4: return 'bg-green-500';
      default: return 'bg-gray-300';
    }
  };

  const getPasswordStrengthText = (score: number) => {
    switch (score) {
      case 0: return 'Very Weak';
      case 1: return 'Weak';
      case 2: return 'Fair';
      case 3: return 'Good';
      case 4: return 'Strong';
      default: return '';
    }
  };

  const onSubmit = async (data: RegistrationFormData) => {
    setIsSubmitting(true);
    setServerError('');
    clearErrors();

    try {
      const response = await apiClient.post('/auth/register', {
        name: data.name || undefined,
        email: data.email,
        password: data.password
      });

      if (response.data.status === 'ok') {
        setVerificationEmail(data.email);
        
        if (response.data.requiresVerification) {
          setRegistrationStep('verification');
        } else {
          // Auto-login or redirect to login
          if (onSuccess) {
            onSuccess();
          }
        }
      }
    } catch (error: any) {
      if (error.response?.data?.errors) {
        // Map server validation errors to form fields
        const serverErrors = error.response.data.errors;
        Object.keys(serverErrors).forEach(field => {
          setError(field as keyof RegistrationFormData, {
            type: 'server',
            message: serverErrors[field]
          });
        });
      } else {
        setServerError(error.response?.data?.message || 'Registration failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCountdown > 0) return;

    try {
      await apiClient.post('/auth/resend-verification', { email: verificationEmail });
      setResendCountdown(30);
    } catch (error: any) {
      setServerError(error.response?.data?.message || 'Failed to resend verification email.');
    }
  };

  const handleCheckVerificationStatus = async () => {
    try {
      const response = await apiClient.get(`/auth/verify/status?email=${verificationEmail}`);
      if (response.data.verified) {
        if (onSuccess) {
          onSuccess();
        }
      }
    } catch (error: any) {
      setServerError(error.response?.data?.message || 'Failed to check verification status.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-dark-bg dark:via-slate-900 dark:to-slate-800 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ 
          type: "spring", 
          stiffness: 300, 
          damping: 30,
          duration: 0.6 
        }}
        className="w-full max-w-md"
      >
        <AnimatePresence mode="wait">
          {registrationStep === 'form' ? (
            <motion.div
              key="registration-form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              {/* Header */}
              <div className="text-center mb-8">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 300 }}
                  className="mx-auto h-16 w-16 bg-gradient-to-br from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 rounded-2xl flex items-center justify-center shadow-lg transition-colors duration-300"
                >
                  <Zap className="h-8 w-8 text-white" />
                </motion.div>
                <motion.h2
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="mt-6 text-3xl font-bold text-gray-900 dark:text-dark-text-primary transition-colors duration-300"
                >
                  Create an account
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="mt-2 text-sm text-gray-600 dark:text-dark-text-secondary transition-colors duration-300"
                >
                  Join Smart Energy Management — secure and easy energy monitoring
                </motion.p>
              </div>

              {/* Registration Form */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="bg-white/80 dark:bg-dark-surface/80 backdrop-blur-sm p-8 rounded-2xl shadow-xl border border-white/20 dark:border-dark-border/20 transition-colors duration-300"
              >
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
                  {/* Server Error */}
                  {serverError && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg"
                    >
                      <div className="flex items-center">
                        <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 mr-2" />
                        <p className="text-sm text-red-700 dark:text-red-400">{serverError}</p>
                      </div>
                    </motion.div>
                  )}

                  {/* Full Name */}
                  <div className="relative">
                    <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-2 transition-colors duration-300">
                      Full Name <span className="text-gray-400">(optional)</span>
                    </label>
                    <input
                      {...register('name')}
                      type="text"
                      id="name"
                      autoComplete="name"
                      className={`w-full px-4 py-3 border rounded-xl bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-muted focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-300 ${
                        errors.name ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 dark:border-dark-border'
                      }`}
                      placeholder="Enter your full name"
                      aria-describedby={errors.name ? 'name-error' : undefined}
                    />
                    {errors.name && (
                      <motion.p
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        id="name-error"
                        className="mt-2 text-sm text-red-600 dark:text-red-400"
                        role="alert"
                      >
                        {errors.name.message}
                      </motion.p>
                    )}
                  </div>

                  {/* Email */}
                  <div className="relative">
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-2 transition-colors duration-300">
                      Email Address *
                    </label>
                    <input
                      {...register('email')}
                      type="email"
                      id="email"
                      autoComplete="email"
                      required
                      className={`w-full px-4 py-3 border rounded-xl bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-muted focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-300 ${
                        errors.email ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 dark:border-dark-border'
                      }`}
                      placeholder="Enter your email address"
                      aria-describedby={errors.email ? 'email-error' : undefined}
                    />
                    {errors.email && (
                      <motion.p
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        id="email-error"
                        className="mt-2 text-sm text-red-600 dark:text-red-400"
                        role="alert"
                      >
                        {errors.email.message}
                      </motion.p>
                    )}
                  </div>

                  {/* Password */}
                  <div className="relative">
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-2 transition-colors duration-300">
                      Password *
                    </label>
                    <div className="relative">
                      <input
                        {...register('password')}
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        autoComplete="new-password"
                        required
                        className={`w-full px-4 py-3 pr-12 border rounded-xl bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-muted focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-300 ${
                          errors.password ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 dark:border-dark-border'
                        }`}
                        placeholder="Create a strong password"
                        aria-describedby={errors.password ? 'password-error' : 'password-help'}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff className="h-5 w-5 text-gray-400 dark:text-dark-text-muted hover:text-gray-600 dark:hover:text-dark-text-secondary transition-colors" />
                        ) : (
                          <Eye className="h-5 w-5 text-gray-400 dark:text-dark-text-muted hover:text-gray-600 dark:hover:text-dark-text-secondary transition-colors" />
                        )}
                      </button>
                    </div>

                    {/* Password Strength Meter */}
                    {password && passwordStrength && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="mt-3"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-gray-600 dark:text-dark-text-secondary">Password strength</span>
                          <span className={`text-xs font-medium ${
                            passwordStrength.score >= 3 ? 'text-green-600 dark:text-green-400' : 
                            passwordStrength.score >= 2 ? 'text-yellow-600 dark:text-yellow-400' : 
                            'text-red-600 dark:text-red-400'
                          }`}>
                            {getPasswordStrengthText(passwordStrength.score)}
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-dark-card rounded-full h-2">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(passwordStrength.score + 1) * 20}%` }}
                            transition={{ duration: 0.3 }}
                            className={`h-2 rounded-full transition-colors duration-300 ${getPasswordStrengthColor(passwordStrength.score)}`}
                          />
                        </div>
                        {passwordStrength.feedback.suggestions.length > 0 && (
                          <div className="mt-2">
                            {passwordStrength.feedback.suggestions.map((suggestion: string, index: number) => (
                              <p key={index} className="text-xs text-gray-600 dark:text-dark-text-secondary">
                                • {suggestion}
                              </p>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}

                    {!password && (
                      <p id="password-help" className="mt-2 text-xs text-gray-500 dark:text-dark-text-muted">
                        Must be 12+ characters with uppercase, lowercase, number, and special character
                      </p>
                    )}

                    {errors.password && (
                      <motion.p
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        id="password-error"
                        className="mt-2 text-sm text-red-600 dark:text-red-400"
                        role="alert"
                      >
                        {errors.password.message}
                      </motion.p>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div className="relative">
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-2 transition-colors duration-300">
                      Confirm Password *
                    </label>
                    <div className="relative">
                      <input
                        {...register('confirmPassword')}
                        type={showConfirmPassword ? 'text' : 'password'}
                        id="confirmPassword"
                        autoComplete="new-password"
                        required
                        className={`w-full px-4 py-3 pr-12 border rounded-xl bg-white dark:bg-dark-card text-gray-900 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-muted focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-300 ${
                          errors.confirmPassword ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 dark:border-dark-border'
                        }`}
                        placeholder="Confirm your password"
                        aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        aria-label={showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-5 w-5 text-gray-400 dark:text-dark-text-muted hover:text-gray-600 dark:hover:text-dark-text-secondary transition-colors" />
                        ) : (
                          <Eye className="h-5 w-5 text-gray-400 dark:text-dark-text-muted hover:text-gray-600 dark:hover:text-dark-text-secondary transition-colors" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <motion.p
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        id="confirm-password-error"
                        className="mt-2 text-sm text-red-600 dark:text-red-400"
                        role="alert"
                      >
                        {errors.confirmPassword.message}
                      </motion.p>
                    )}
                  </div>

                  {/* Terms and Conditions */}
                  <div className="relative">
                    <div className="flex items-start">
                      <input
                        {...register('terms')}
                        type="checkbox"
                        id="terms"
                        className={`mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-dark-border rounded transition-colors duration-300 ${
                          errors.terms ? 'border-red-500' : ''
                        }`}
                        aria-describedby={errors.terms ? 'terms-error' : undefined}
                      />
                      <label htmlFor="terms" className="ml-3 text-sm text-gray-700 dark:text-dark-text-secondary transition-colors duration-300">
                        I agree to the{' '}
                        <a href="/terms" className="text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 underline transition-colors duration-300">
                          Terms of Service
                        </a>{' '}
                        and{' '}
                        <a href="/privacy" className="text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 underline transition-colors duration-300">
                          Privacy Policy
                        </a>
                      </label>
                    </div>
                    {errors.terms && (
                      <motion.p
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        id="terms-error"
                        className="mt-2 text-sm text-red-600 dark:text-red-400"
                        role="alert"
                      >
                        {errors.terms.message}
                      </motion.p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <motion.button
                    type="submit"
                    disabled={isSubmitting || !isValid}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-xl text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl transition-all duration-300"
                  >
                    {isSubmitting ? (
                      <div className="flex items-center">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Creating account...
                      </div>
                    ) : (
                      'Create Account'
                    )}
                  </motion.button>

                  {/* Back to Login */}
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={onBackToLogin}
                      className="inline-flex items-center text-sm text-gray-600 dark:text-dark-text-secondary hover:text-gray-900 dark:hover:text-dark-text-primary transition-colors duration-300"
                    >
                      <ArrowLeft className="h-4 w-4 mr-1" />
                      Back to login
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key="verification-step"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              {/* Verification Step */}
              <div className="text-center mb-8">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 300 }}
                  className="mx-auto h-16 w-16 bg-gradient-to-br from-green-600 to-emerald-600 rounded-2xl flex items-center justify-center shadow-lg"
                >
                  <Mail className="h-8 w-8 text-white" />
                </motion.div>
                <motion.h2
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="mt-6 text-3xl font-bold text-gray-900 dark:text-dark-text-primary"
                >
                  Check your email
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="mt-2 text-sm text-gray-600 dark:text-dark-text-secondary"
                >
                  We've sent a verification link to
                </motion.p>
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  className="font-medium text-gray-900 dark:text-dark-text-primary"
                >
                  {verificationEmail}
                </motion.p>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="bg-white/80 dark:bg-dark-surface/80 backdrop-blur-sm p-8 rounded-2xl shadow-xl border border-white/20 dark:border-dark-border/20"
              >
                {serverError && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg"
                  >
                    <div className="flex items-center">
                      <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 mr-2" />
                      <p className="text-sm text-red-700 dark:text-red-400">{serverError}</p>
                    </div>
                  </motion.div>
                )}

                <div className="space-y-4">
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <div className="flex items-start">
                      <CheckCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 mr-3" />
                      <div>
                        <p className="text-sm font-medium text-blue-900 dark:text-blue-300">Verification Required</p>
                        <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
                          Click the link in your email to verify your account. The link expires in 24 hours.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <button
                      onClick={handleResendVerification}
                      disabled={resendCountdown > 0}
                      className="w-full py-3 px-4 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-dark-text-secondary rounded-xl hover:bg-gray-50 dark:hover:bg-dark-card disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
                    >
                      {resendCountdown > 0 ? `Resend in ${resendCountdown}s` : 'Resend verification email'}
                    </button>

                    <button
                      onClick={handleCheckVerificationStatus}
                      className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl"
                    >
                      I verified — check status
                    </button>

                    <button
                      onClick={() => setRegistrationStep('form')}
                      className="w-full py-3 px-4 text-gray-600 dark:text-dark-text-secondary hover:text-gray-900 dark:hover:text-dark-text-primary transition-colors duration-300"
                    >
                      Change email address
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
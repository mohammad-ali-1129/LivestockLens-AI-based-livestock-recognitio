import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { Shield, Eye, EyeOff, Lock, Mail, User as UserIcon, Building2, CheckCircle2, Cpu, ArrowRight, KeyRound } from 'lucide-react';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, setAuthenticatedUser } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');

  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const googleClientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '';
  const isGoogleConfigured =
    Boolean(googleClientId) &&
    !googleClientId.includes('example') &&
    !googleClientId.includes('your_google_client_id') &&
    googleClientId !== 'not-configured';

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setIsAuthenticating(true);
    setStatusMessage('VERIFYING CREDENTIALS...');

    try {
      const data = await authService.login(email, password, rememberMe);
      setStatusMessage('ESTABLISHING SECURE SESSION...');
      await setAuthenticatedUser(data.user);
      navigate('/dashboard');
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed.');
    } finally {
      setIsAuthenticating(false);
      setStatusMessage(null);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setIsAuthenticating(true);
    setStatusMessage('CREATING FARMER ACCOUNT...');

    try {
      const data = await authService.register(name, email, password, farmName || undefined);
      await setAuthenticatedUser(data.user);
      navigate('/dashboard');
    } catch (err: any) {
      setErrorMessage(err.message || 'Registration failed.');
    } finally {
      setIsAuthenticating(false);
      setStatusMessage(null);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setIsAuthenticating(true);
    try {
      const res = await authService.forgotPassword(email);
      setInfoMessage(
        res.devResetToken
          ? `${res.message} Dev Reset Token: ${res.devResetToken}`
          : res.message
      );
      if (res.devResetToken) {
        setResetToken(res.devResetToken);
        setMode('reset');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not process reset request.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setIsAuthenticating(true);
    try {
      const res = await authService.resetPassword(resetToken, newPassword);
      setInfoMessage(res.message);
      setMode('login');
      setPassword('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Password reset failed.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: any) => {
    if (!credentialResponse?.credential) {
      setErrorMessage('Google Sign-In did not return an ID credential.');
      return;
    }
    setErrorMessage(null);
    setIsAuthenticating(true);
    setStatusMessage('VERIFYING GOOGLE ID TOKEN...');
    try {
      const data = await authService.loginWithGoogle(credentialResponse.credential);
      await setAuthenticatedUser(data.user);
      navigate('/dashboard');
    } catch (err: any) {
      setErrorMessage(err.message || 'Google authentication failed.');
    } finally {
      setIsAuthenticating(false);
      setStatusMessage(null);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 md:p-8 overflow-hidden bg-[#07111D]">
      <img
        src="/images/login_hero_bg.jpg"
        alt="Livestock Farm"
        className="absolute inset-0 w-full h-full object-cover brightness-[0.45] contrast-[1.1] scale-105 transition-transform duration-1000"
      />

      <div className="absolute inset-0 bg-gradient-to-r from-[#07111D]/90 via-[#07111D]/70 to-[#07111D]/90" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#07111D] via-transparent to-[#07111D]/80" />

      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(45, 226, 230, 0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(45, 226, 230, 0.2) 1px, transparent 1px)',
          backgroundSize: '50px 50px',
        }}
      />

      <div className="absolute top-6 left-6 md:top-10 md:left-10 z-20 flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2DE2E6]/30 to-[#06B6D4]/10 border border-[#2DE2E6]/40 flex items-center justify-center text-[#2DE2E6] shadow-[0_0_20px_rgba(45,226,230,0.2)]">
          <Shield className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display font-black text-lg md:text-xl text-white tracking-widest leading-none">
            AI LIVESTOCK
          </h1>
          <p className="text-xs font-semibold text-[#2DE2E6] tracking-wider mt-0.5 uppercase">
            INTELLIGENCE PLATFORM
          </p>
          <p className="text-[10px] font-mono text-slate-400 tracking-widest mt-1">SEE. UNDERSTAND. PROTECT.</p>
        </div>
      </div>

      <div className="relative z-20 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-20 pb-16">
        <div className="lg:col-span-7 space-y-6 hidden lg:block pr-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#2DE2E6]/10 border border-[#2DE2E6]/30 text-[#2DE2E6] text-xs font-mono">
            <Cpu className="w-3.5 h-3.5" />
            <span>ENTERPRISE VETERINARY VISION PLATFORM</span>
          </div>

          <h2 className="font-display text-4xl xl:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Next-Generation <br />
            <span className="bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] bg-clip-text text-transparent">
              Livestock Intelligence
            </span>
          </h2>

          <p className="text-sm text-slate-300 max-w-lg leading-relaxed">
            Real-time computer vision, individual RFID telemetry, breed classification, health risk intelligence, veterinary workflows, and milk yield analytics.
          </p>

          <div className="glass-panel p-5 rounded-2xl border border-[rgba(120,220,255,0.15)] max-w-md">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
              <span className="text-xs font-bold text-slate-300 tracking-wider">SYSTEM STATUS</span>
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#10B981]" />
                <span>SECURE AUTH READY</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-300">
              <div className="flex items-center justify-between p-2 rounded bg-[#07111D]/80 border border-slate-800">
                <span>Computer Vision</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-[#07111D]/80 border border-slate-800">
                <span>MongoDB Persistence</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-[#07111D]/80 border border-slate-800">
                <span>Health Intelligence</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-[#07111D]/80 border border-slate-800">
                <span>RBAC & Sessions</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 w-full max-w-[440px] mx-auto">
          <div className="glass-panel p-8 rounded-3xl border border-[rgba(120,220,255,0.2)] shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
            <div className="mb-4">
              <h3 className="font-display text-xl font-bold text-white tracking-wide">
                {mode === 'login' && 'WELCOME BACK'}
                {mode === 'register' && 'CREATE ACCOUNT'}
                {mode === 'forgot' && 'RESET PASSWORD'}
                {mode === 'reset' && 'SET NEW PASSWORD'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {mode === 'login' && 'Sign in with verified credentials or Google Identity.'}
                {mode === 'register' && 'Register a new Farmer workspace account.'}
                {mode === 'forgot' && 'Request a secure password reset token.'}
                {mode === 'reset' && 'Enter your reset token and new password.'}
              </p>
            </div>

            {/* Mode Switcher */}
            {(mode === 'login' || mode === 'register') && (
              <div className="grid grid-cols-2 gap-1 bg-[#07111D] p-1 rounded-xl border border-[rgba(120,220,255,0.1)] mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMessage(null);
                  }}
                  className={`py-1.5 text-xs font-mono font-bold rounded-lg transition-all ${
                    mode === 'login' ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/40' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  SIGN IN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMessage(null);
                  }}
                  className={`py-1.5 text-xs font-mono font-bold rounded-lg transition-all ${
                    mode === 'register' ? 'bg-[#0D1C2A] text-[#2DE2E6] border border-[#2DE2E6]/40' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  REGISTER
                </button>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 mb-4 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs">
                {errorMessage}
              </div>
            )}

            {infoMessage && (
              <div className="p-3 mb-4 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs break-all">
                {infoMessage}
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@farm.com"
                      required
                      className="w-full glass-input rounded-xl pl-10 pr-4 py-3 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className="w-full glass-input rounded-xl pl-10 pr-10 py-3 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-[#2DE2E6]"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMessage(null);
                      setInfoMessage(null);
                    }}
                    className="text-[#2DE2E6] hover:underline font-medium"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="w-full py-3.5 mt-2 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 hover:opacity-95 shadow-[0_0_20px_rgba(45,226,230,0.3)] transition-all disabled:opacity-60"
                >
                  {isAuthenticating ? (
                    <span className="font-mono text-[11px] animate-pulse">
                      {statusMessage || 'AUTHENTICATING...'}
                    </span>
                  ) : (
                    <>
                      <span>SIGN IN SECURELY</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Full Name"
                      className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Farm Name (Optional)</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={farmName}
                      onChange={(e) => setFarmName(e.target.value)}
                      placeholder="e.g. Sunrise Dairy Farm"
                      className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="you@farm.com"
                      className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Password (min 8 chars)</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      placeholder="Create a strong password"
                      className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-xs text-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="w-full py-3 mt-1 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2"
                >
                  <span>{isAuthenticating ? 'CREATING...' : 'CREATE FARMER ACCOUNT'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Account Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@farm.com"
                    className="w-full glass-input rounded-xl px-4 py-3 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs uppercase"
                >
                  Send Reset Instructions
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-xs text-slate-400 hover:text-white"
                >
                  Back to Sign In
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleResetPassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Reset Token</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      required
                      className="w-full glass-input rounded-xl pl-10 pr-4 py-2.5 text-xs text-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full glass-input rounded-xl px-4 py-2.5 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#2DE2E6] to-[#06B6D4] text-[#07111D] font-extrabold text-xs uppercase"
                >
                  Update Password
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-xs text-slate-400 hover:text-white"
                >
                  Back to Sign In
                </button>
              </form>
            )}

            {(mode === 'login' || mode === 'register') && (
              <>
                <div className="relative my-4 flex items-center justify-center">
                  <div className="w-full border-t border-slate-800" />
                  <span className="bg-[#0B1724] px-3 text-[10px] font-mono text-slate-500 uppercase absolute">OR</span>
                </div>

                {isGoogleConfigured ? (
                  <div className="flex justify-center">
                    <GoogleLogin
                      onSuccess={handleGoogleSuccess}
                      onError={() => setErrorMessage('Google Sign-In was cancelled or failed.')}
                      theme="filled_black"
                      shape="pill"
                      width="360"
                    />
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-[#07111D]/80 border border-slate-800 text-[11px] text-slate-400 text-center space-y-1">
                    <p className="font-semibold text-slate-300">Google Sign-In Ready for Client ID</p>
                    <p>
                      Set <code className="text-[#2DE2E6]">VITE_GOOGLE_CLIENT_ID</code> and{' '}
                      <code className="text-[#2DE2E6]">GOOGLE_CLIENT_ID</code> in <code className="text-[#2DE2E6]">.env</code> to enable live Google Identity verification.
                    </p>
                  </div>
                )}
              </>
            )}

            {/* Development-only demo account quick-fill */}
            {(import.meta as any).env?.DEV && mode === 'login' && (
              <div className="mt-4 pt-3 border-t border-slate-800/80">
                <p className="text-[10px] font-mono text-slate-500 uppercase mb-2">
                  Dev Seed Credentials (Pass: Demo@1234)
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: 'Farmer', email: 'dr.sharma@agrotech.ai' },
                    { label: 'Vet', email: 'vet.rao@agrotech.ai' },
                    { label: 'Admin', email: 'admin@agrotech.ai' },
                  ].map((d) => (
                    <button
                      key={d.label}
                      type="button"
                      onClick={() => {
                        setEmail(d.email);
                        setPassword('Demo@1234');
                      }}
                      className="py-1.5 rounded-lg bg-[#07111D] hover:bg-[#0D1C2A] border border-slate-800 text-[10px] font-mono text-slate-300 hover:text-[#2DE2E6]"
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

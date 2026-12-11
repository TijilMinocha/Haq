import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useLogin, useRegister } from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { getSessionRole, isOperator, subscribeOperator } from '@/lib/authStore';

export function AccountScreen() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isHi = i18n.language !== 'en';

  const loggedIn = useSyncExternalStore(subscribeOperator, isOperator);
  const role = useSyncExternalStore(subscribeOperator, getSessionRole);

  const login = useLogin();
  const register = useRegister();

  const [tab, setTab] = useState<'signup' | 'login'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (loggedIn) {
    return <Navigate to={role === 'operator' ? '/operator' : '/dashboard'} replace />;
  }

  const nextPath = (location.state as { from?: string } | null)?.from || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (tab === 'signup') {
        await register.mutateAsync({ name: name.trim(), email: email.trim(), password });
      } else {
        await login.mutateAsync({ email: email.trim(), password, role: 'citizen' });
      }
      navigate(nextPath, { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isHi
            ? 'कृपया सही जानकारी भरें।'
            : 'Please check your details and try again.',
      );
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-6 pt-2">
      <div className="text-center space-y-1.5">
        <span className="flex h-14 w-14 mx-auto items-center justify-center rounded-2xl bg-teal-100 text-[#0f766e] text-2xl">
          👤
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {isHi ? 'नागरिक खाता (User Login)' : 'Citizen Sign In / Sign Up'}
        </h1>
        <p className="text-sm text-slate-600">
          {isHi
            ? 'बीमा जाँचने, दावा करने और अपने केस व काग़ज़ात सुरक्षित रखने के लिए खाता बनाएँ।'
            : 'Create an account or log in to check covers, file claims, and keep your documents safely saved.'}
        </p>
      </div>

      <Card className="p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setTab('signup');
              setErrorMsg(null);
            }}
            className={`py-2 text-sm font-bold rounded-lg transition-colors cursor-pointer ${
              tab === 'signup' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            {isHi ? 'नया खाता (Sign Up)' : 'Create Account'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
            }}
            className={`py-2 text-sm font-bold rounded-lg transition-colors cursor-pointer ${
              tab === 'login' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            {isHi ? 'लॉगिन (Log In)' : 'Log In'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {tab === 'signup' && (
            <Input
              label={isHi ? 'पूरा नाम' : 'Full Name'}
              placeholder={isHi ? 'जैसे: सुनीता देवी' : 'e.g. Sunita Devi'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}

          <Input
            label={isHi ? 'ईमेल पता' : 'Email Address'}
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            label={isHi ? 'पासवर्ड (कम से कम 6 अक्षर)' : 'Password (min 6 characters)'}
            type="password"
            minLength={6}
            placeholder="••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {errorMsg && (
            <div className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800 border border-red-200">
              {errorMsg}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={register.isPending || login.isPending}
          >
            {tab === 'signup'
              ? isHi
                ? 'खाता बनाएँ और आगे बढ़ें →'
                : 'Create Free Account →'
              : isHi
                ? 'लॉगिन करें →'
                : 'Log In →'}
          </Button>
        </form>
      </Card>

      <p className="text-center text-xs text-slate-500">
        {isHi ? 'क्या आप बैंक मित्र / CSP ऑपरेटर हैं?' : 'Are you a Bank Mitra / CSP Operator?'}{' '}
        <Link to="/operator/login" className="font-semibold text-[#0f766e] hover:underline">
          {isHi ? 'बैंक मित्र लॉगिन →' : 'Bank Mitra Login →'}
        </Link>
      </p>
    </div>
  );
}

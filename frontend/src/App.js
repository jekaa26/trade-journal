import React, { useState, useEffect, createContext, useContext } from "react";
import "./App.css";
import axios from "axios";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Theme Context
const ThemeContext = createContext();

const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState('light');
  const [settings, setSettings] = useState(null);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    updateSettings({ theme: newTheme });
  };

  const updateSettings = async (newSettings) => {
    try {
      const response = await axios.put(`${API}/settings`, newSettings, { withCredentials: true });
      setSettings(response.data);
      if (newSettings.theme) {
        setTheme(newSettings.theme);
        // Apply theme to document
        document.documentElement.classList.toggle('dark', newSettings.theme === 'dark');
      }
    } catch (error) {
      console.error('Error updating settings:', error);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await axios.get(`${API}/settings`, { withCredentials: true });
      setSettings(response.data);
      setTheme(response.data.theme);
      document.documentElement.classList.toggle('dark', response.data.theme === 'dark');
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, settings, updateSettings, fetchSettings }}>
      {children}
    </ThemeContext.Provider>
  );
};

const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};

// Auth Context
const AuthContext = createContext();

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
      setUser(response.data);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const processSessionId = async (sessionId) => {
    try {
      setLoading(true);
      await axios.post(`${API}/auth/session`, { session_id: sessionId }, { withCredentials: true });
      await checkAuth();
      // Clean URL fragment
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (error) {
      console.error('Authentication failed:', error);
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
      setUser(null);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  useEffect(() => {
    // Check for session_id in URL fragment
    const fragment = window.location.hash.substring(1);
    const params = new URLSearchParams(fragment);
    const sessionId = params.get('session_id');

    if (sessionId) {
      processSessionId(sessionId);
    } else {
      checkAuth();
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

// Login Component
const LoginPage = () => {
  const handleLogin = () => {
    const redirectUrl = `${window.location.origin}/dashboard`;
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">יומן מסחר מקצועי</h1>
          <h2 className="text-xl font-semibold text-blue-600 mb-4">Professional Trading Journal</h2>
          <p className="text-gray-600">נהל את העסקאות שלך בצורה מקצועית ושפר את הביצועים</p>
        </div>
        
        <div className="space-y-4">
          <button
            onClick={handleLogin}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition duration-200 flex items-center justify-center space-x-2"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>התחבר עם Google</span>
          </button>
          
          <div className="text-sm text-gray-500">
            <p>בלחיצה על התחבר, אתה מסכים לתנאי השימוש</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Position Size Calculator Component
const PositionSizeCalculator = () => {
  const [portfolioSize, setPortfolioSize] = useState('');
  const [riskPercentage, setRiskPercentage] = useState('2');
  const [entryPrice, setEntryPrice] = useState('');
  const [stopLossPrice, setStopLossPrice] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const calculatePositionSize = async () => {
    if (!portfolioSize || !entryPrice || !stopLossPrice) {
      alert('אנא מלא את כל השדות הנדרשים');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/calculate-position-size`, {
        portfolio_size: parseFloat(portfolioSize),
        risk_percentage: parseFloat(riskPercentage),
        entry_price: parseFloat(entryPrice),
        stop_loss_price: parseFloat(stopLossPrice)
      }, { withCredentials: true });
      
      setResult(response.data);
    } catch (error) {
      console.error('Error calculating position size:', error);
      alert('שגיאה בחישוב גודל הפוזיציה');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-bold text-gray-900 mb-4 text-right">מחשבון גודל פוזיציה</h3>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">גודל תיק (₪)</label>
          <input
            type="number"
            value={portfolioSize}
            onChange={(e) => setPortfolioSize(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            placeholder="100000"
          />
        </div>
        
        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">אחוז סיכון (%)</label>
          <input
            type="number"
            value={riskPercentage}
            onChange={(e) => setRiskPercentage(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            placeholder="2"
            step="0.1"
          />
        </div>
        
        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">מחיר כניסה (₪)</label>
          <input
            type="number"
            value={entryPrice}
            onChange={(e) => setEntryPrice(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            placeholder="100"
            step="0.01"
          />
        </div>
        
        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">מחיר סטופ לוס (₪)</label>
          <input
            type="number"
            value={stopLossPrice}
            onChange={(e) => setStopLossPrice(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            placeholder="95"
            step="0.01"
          />
        </div>
      </div>
      
      <button
        onClick={calculatePositionSize}
        disabled={loading}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition duration-200 mb-4"
      >
        {loading ? 'מחשב...' : 'חשב גודל פוזיציה'}
      </button>
      
      {result && (
        <div className="bg-gray-50 rounded-lg p-4 text-right">
          <h4 className="font-semibold text-gray-900 mb-2">תוצאות החישוב:</h4>
          <div className="space-y-2 text-sm">
            <p><span className="font-medium">גודל פוזיציה מומלץ:</span> {result.position_size.toLocaleString()} יחידות</p>
            <p><span className="font-medium">סכום סיכון:</span> ₪{result.risk_amount.toLocaleString()}</p>
            <p><span className="font-medium">הפסד מקסימלי:</span> ₪{result.max_loss.toLocaleString()}</p>
            <p className="text-xs text-gray-600 mt-2">{result.calculation_details}</p>
          </div>
        </div>
      )}
    </div>
  );
};
// Settings Component - NEW ADVANCED FEATURE
const SettingsPanel = () => {
  const { theme, toggleTheme, settings, updateSettings } = useTheme();
  const [apiKeys, setApiKeys] = useState({});
  const [showApiForm, setShowApiForm] = useState(false);
  const [apiProvider, setApiProvider] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchApiKeys();
  }, []);

  const fetchApiKeys = async () => {
    try {
      const response = await axios.get(`${API}/settings`, { withCredentials: true });
      const providerKeys = Object.keys(response.data.api_keys || {});
      const keyStatus = {};
      providerKeys.forEach(provider => {
        keyStatus[provider] = '****' + response.data.api_keys[provider].slice(-4);
      });
      setApiKeys(keyStatus);
    } catch (error) {
      console.error('Error fetching API keys:', error);
    }
  };

  const handleApiKeySubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await axios.post(`${API}/settings/api-key`, {
        provider: apiProvider,
        api_key: apiKey
      }, { withCredentials: true });
      
      setShowApiForm(false);
      setApiProvider('');
      setApiKey('');
      await fetchApiKeys();
      alert('מפתח API נשמר בהצלחה');
    } catch (error) {
      console.error('Error saving API key:', error);
      alert('שגיאה בשמירת מפתח API');
    } finally {
      setLoading(false);
    }
  };

  const deleteApiKey = async (provider) => {
    if (!confirm(`האם אתה בטוח שברצונך למחוק את מפתח ${provider}?`)) return;

    try {
      await axios.delete(`${API}/settings/api-key/${provider}`, { withCredentials: true });
      await fetchApiKeys();
      alert('מפתח API נמחק בהצלחה');
    } catch (error) {
      console.error('Error deleting API key:', error);
      alert('שגיאה במחיקת מפתח API');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-gradient-to-l from-indigo-600 to-purple-600 dark:from-indigo-800 dark:to-purple-800 rounded-xl p-6 text-white text-right">
        <h2 className="text-2xl font-bold mb-2">⚙️ הגדרות מערכת</h2>
        <p className="text-indigo-100">נהל את ההעדפות והאינטגרציות שלך</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Theme Settings */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 text-right">🎨 מראה ועיצוב</h3>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div className="text-right">
                <h4 className="font-medium text-gray-900 dark:text-white">מצב תצוגה</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300">בחר בין מצב יום למצב לילה</p>
              </div>
              <button
                onClick={toggleTheme}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  theme === 'dark' ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    theme === 'dark' ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                theme === 'light' 
                  ? 'border-blue-500 bg-blue-50' 
                  : 'border-gray-300 bg-gray-50'
              }`} onClick={() => updateSettings({ theme: 'light' })}>
                <div className="text-center">
                  <div className="text-2xl mb-2">☀️</div>
                  <p className="text-sm font-medium">מצב יום</p>
                </div>
              </div>
              
              <div className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                theme === 'dark' 
                  ? 'border-blue-500 bg-blue-50' 
                  : 'border-gray-300 bg-gray-50'
              }`} onClick={() => updateSettings({ theme: 'dark' })}>
                <div className="text-center">
                  <div className="text-2xl mb-2">🌙</div>
                  <p className="text-sm font-medium">מצב לילה</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* API Keys Management */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <button
              onClick={() => setShowApiForm(true)}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm transition duration-200"
            >
              ➕ הוסף מפתח
            </button>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white text-right">🔑 מפתחות API</h3>
          </div>

          <div className="space-y-3">
            {Object.entries(apiKeys).length > 0 ? (
              Object.entries(apiKeys).map(([provider, keyDisplay]) => (
                <div key={provider} className="flex justify-between items-center p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <button
                    onClick={() => deleteApiKey(provider)}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    🗑️ מחק
                  </button>
                  <div className="text-right">
                    <h4 className="font-medium text-gray-900 dark:text-white capitalize">{provider}</h4>
                    <p className="text-sm text-gray-600 dark:text-gray-300 font-mono">{keyDisplay}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <div className="text-4xl mb-2">🔐</div>
                <p>לא הוגדרו מפתחות API</p>
              </div>
            )}
          </div>

          {/* Provider Info */}
          <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900 rounded-lg">
            <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2 text-right">ספקים נתמכים</h4>
            <div className="text-sm text-blue-800 dark:text-blue-200 space-y-1 text-right">
              <p>• OpenAI (GPT-5, GPT-4o) - לניתוח AI מתקדם</p>
              <p>• Anthropic (Claude) - לחוות דעת מקצועיות</p>
              <p>• Custom - למפתחות מותאמים אישית</p>
            </div>
          </div>
        </div>
      </div>

      {/* API Key Form Modal */}
      {showApiForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 text-right">הוספת מפתח API</h3>
            
            <form onSubmit={handleApiKeySubmit} className="space-y-4">
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">ספק API</label>
                <select
                  value={apiProvider}
                  onChange={(e) => setApiProvider(e.target.value)}
                  required
                  className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-right"
                >
                  <option value="">בחר ספק...</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="custom">מותאם אישית</option>
                </select>
              </div>
              
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">מפתח API</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  required
                  className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-right"
                  placeholder="sk-..."
                />
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2 px-4 rounded-lg transition duration-200"
                >
                  {loading ? 'שומר...' : 'שמור'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowApiForm(false)}
                  className="flex-1 bg-gray-500 hover:bg-gray-600 text-white py-2 px-4 rounded-lg transition duration-200"
                >
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Additional Settings */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 text-right">🔧 הגדרות נוספות</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 text-right">מטבע ברירת מחדל</label>
            <select
              value={settings?.currency || 'USD'}
              onChange={(e) => updateSettings({ currency: e.target.value })}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-right"
            >
              <option value="USD">דולר אמריקאי (USD)</option>
              <option value="ILS">שקל ישראלי (ILS)</option>
              <option value="EUR">יורו (EUR)</option>
              <option value="GBP">פאונד בריטי (GBP)</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 text-right">אזור זמן</label>
            <select
              value={settings?.timezone || 'UTC'}
              onChange={(e) => updateSettings({ timezone: e.target.value })}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-right"
            >
              <option value="UTC">UTC</option>
              <option value="Asia/Jerusalem">ישראל</option>
              <option value="America/New_York">ניו יורק</option>
              <option value="Europe/London">לונדון</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};

// Strategy Management Component - NEW ADVANCED FEATURE
const StrategyManager = () => {
  const [strategies, setStrategies] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editStrategy, setEditStrategy] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    color: '#3B82F6'
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchStrategies();
  }, []);

  const fetchStrategies = async () => {
    try {
      const response = await axios.get(`${API}/strategies`, { withCredentials: true });
      setStrategies(response.data);
    } catch (error) {
      console.error('Error fetching strategies:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editStrategy) {
        await axios.put(`${API}/strategies/${editStrategy.id}`, formData, { withCredentials: true });
      } else {
        await axios.post(`${API}/strategies`, formData, { withCredentials: true });
      }
      
      setShowForm(false);
      setEditStrategy(null);
      setFormData({ name: '', description: '', color: '#3B82F6' });
      await fetchStrategies();
    } catch (error) {
      console.error('Error saving strategy:', error);
      alert('שגיאה בשמירת האסטרטגיה');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (strategy) => {
    setEditStrategy(strategy);
    setFormData({
      name: strategy.name,
      description: strategy.description || '',
      color: strategy.color
    });
    setShowForm(true);
  };

  const handleDelete = async (strategyId) => {
    if (!confirm('האם אתה בטוח שברצונך למחוק את האסטרטגיה?')) return;

    try {
      await axios.delete(`${API}/strategies/${strategyId}`, { withCredentials: true });
      await fetchStrategies();
    } catch (error) {
      console.error('Error deleting strategy:', error);
      alert('שגיאה במחיקת האסטרטגיה');
    }
  };

  const predefinedStrategies = [
    'פריצה טכנית', 'גאפ אפ/דאון', 'סיבוב מגמה', 'תמיכה והתנגדות', 
    'ממוצעים נעים', 'RSI אוברבוט/אוברסולד', 'דוחות רבעוניים', 'חדשות חברה',
    'מומנטום', 'מין ריברסל', 'פיבונאצ\'י רטרייסמנט', 'בריקאאוט'
  ];

  const quickAddStrategy = (strategyName) => {
    setFormData({
      name: strategyName,
      description: `אסטרטגיית ${strategyName} - נוצרה אוטומטית`,
      color: '#' + Math.floor(Math.random()*16777215).toString(16)
    });
    setShowForm(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-l from-purple-600 to-indigo-600 rounded-lg p-6 text-white text-right">
        <h2 className="text-2xl font-bold mb-2">📊 ניהול אסטרטגיות מסחר</h2>
        <p className="text-purple-100">נהל ומעקב אחר האסטרטגיות שלך למסחר מקצועי</p>
      </div>

      {/* Quick Add Predefined Strategies */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4 text-right">אסטרטגיות נפוצות</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {predefinedStrategies.map((strategy) => (
            <button
              key={strategy}
              onClick={() => quickAddStrategy(strategy)}
              className="bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 border border-blue-200 rounded-lg p-3 text-sm font-medium text-blue-800 transition duration-200 text-right"
            >
              + {strategy}
            </button>
          ))}
        </div>
      </div>

      {/* Add Strategy Button */}
      <div className="flex justify-end">
        <button
          onClick={() => {
            setEditStrategy(null);
            setFormData({ name: '', description: '', color: '#3B82F6' });
            setShowForm(true);
          }}
          className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold py-3 px-6 rounded-lg transition duration-200 flex items-center space-x-2"
        >
          <span>➕</span>
          <span>הוסף אסטרטגיה חדשה</span>
        </button>
      </div>

      {/* Strategy Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-bold text-gray-900 mb-4 text-right">
              {editStrategy ? 'עריכת אסטרטגיה' : 'אסטרטגיה חדשה'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 mb-2">שם האסטרטגיה</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg text-right"
                  placeholder="לדוגמה: פריצה טכנית"
                  required
                />
              </div>
              
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 mb-2">תיאור</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full p-3 border border-gray-300 rounded-lg text-right"
                  rows={3}
                  placeholder="תאר את האסטרטגיה..."
                />
              </div>
              
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 mb-2">צבע זיהוי</label>
                <div className="flex items-center space-x-2">
                  <input
                    type="color"
                    value={formData.color}
                    onChange={(e) => setFormData({...formData, color: e.target.value})}
                    className="w-12 h-12 border border-gray-300 rounded-lg cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formData.color}
                    onChange={(e) => setFormData({...formData, color: e.target.value})}
                    className="flex-1 p-3 border border-gray-300 rounded-lg text-left"
                    placeholder="#3B82F6"
                  />
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-2 px-4 rounded-lg transition duration-200"
                >
                  {loading ? 'שומר...' : (editStrategy ? 'עדכן' : 'שמור')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 bg-gray-500 hover:bg-gray-600 text-white py-2 px-4 rounded-lg transition duration-200"
                >
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Strategies List */}
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-xl font-bold text-gray-900 text-right">האסטרטגיות שלי ({strategies.length})</h3>
        </div>
        
        {strategies.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
            {strategies.map((strategy) => (
              <div key={strategy.id} className="border rounded-lg p-4 hover:shadow-md transition duration-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleEdit(strategy)}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDelete(strategy.id)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      🗑️
                    </button>
                  </div>
                  <div 
                    className="w-4 h-4 rounded-full border-2 border-gray-300"
                    style={{ backgroundColor: strategy.color }}
                  ></div>
                </div>
                
                <h4 className="font-bold text-gray-900 mb-2 text-right">{strategy.name}</h4>
                {strategy.description && (
                  <p className="text-sm text-gray-600 mb-3 text-right">{strategy.description}</p>
                )}
                
                <div className="text-xs text-gray-400 text-right">
                  נוצרה: {new Date(strategy.created_at).toLocaleDateString('he-IL')}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-8 text-center text-gray-500">
            <div className="text-4xl mb-4">📈</div>
            <p>עדיין לא הוספת אסטרטגיות</p>
            <p className="text-sm">התחל בהוספת אסטרטגיות כדי לארגן את העסקאות שלך</p>
          </div>
        )}
      </div>
    </div>
  );
};

// AI Agent Component - NEW ADVANCED FEATURE
const AIAgent = () => {
  const [analysisType, setAnalysisType] = useState('portfolio');
  const [language, setLanguage] = useState('hebrew');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [selectedTrade, setSelectedTrade] = useState('');
  const [trades, setTrades] = useState([]);

  useEffect(() => {
    fetchTrades();
  }, []);

  const fetchTrades = async () => {
    try {
      const response = await axios.get(`${API}/trades`, { withCredentials: true });
      setTrades(response.data);
    } catch (error) {
      console.error('Error fetching trades:', error);
    }
  };

  const runAIAnalysis = async () => {
    if (!analysisType) return;
    
    setLoading(true);
    setAnalysis(null);
    
    try {
      let response;
      
      if (analysisType === 'portfolio') {
        response = await axios.post(`${API}/ai-portfolio-analysis?language=${language}`, {}, { withCredentials: true });
      } else if (analysisType === 'trade' && selectedTrade) {
        response = await axios.post(`${API}/ai-trade-analysis/${selectedTrade}?language=${language}`, {}, { withCredentials: true });
      } else {
        alert(language === 'hebrew' ? 'אנא בחר עסקה לניתוח' : 'Please select a trade for analysis');
        setLoading(false);
        return;
      }
      
      setAnalysis(response.data);
    } catch (error) {
      console.error('AI Analysis error:', error);
      alert(language === 'hebrew' ? 'שגיאה בניתוח AI' : 'AI Analysis error');
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (risk) => {
    switch (risk) {
      case 'High': return 'text-red-600';
      case 'Medium': return 'text-yellow-600';
      case 'Low': return 'text-green-600';
      default: return 'text-gray-600';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-l from-blue-600 to-purple-600 rounded-lg p-6 text-white text-right">
        <h2 className="text-2xl font-bold mb-2">🤖 סוכן AI מתקדם</h2>
        <p className="text-blue-100">ניתוח חכם ומקצועי לתיק המסחר שלך עם GPT-5</p>
      </div>

      {/* Analysis Controls */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4 text-right">הגדרות ניתוח</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">סוג ניתוח</label>
            <select
              value={analysisType}
              onChange={(e) => setAnalysisType(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            >
              <option value="portfolio">ניתוח תיק כולל</option>
              <option value="trade">ניתוח עסקה בודדת</option>
            </select>
          </div>
          
          {analysisType === 'trade' && (
            <div className="text-right">
              <label className="block text-sm font-medium text-gray-700 mb-2">בחר עסקה</label>
              <select
                value={selectedTrade}
                onChange={(e) => setSelectedTrade(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              >
                <option value="">בחר עסקה...</option>
                {trades.map((trade) => (
                  <option key={trade.id} value={trade.id}>
                    {trade.asset} - {trade.date} ({trade.status === 'open' ? 'פתוחה' : 'סגורה'})
                  </option>
                ))}
              </select>
            </div>
          )}
          
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">שפת ניתוח</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            >
              <option value="hebrew">עברית</option>
              <option value="english">English</option>
            </select>
          </div>
        </div>

        <button
          onClick={runAIAnalysis}
          disabled={loading || (analysisType === 'trade' && !selectedTrade)}
          className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:bg-gray-400 text-white font-bold py-4 px-6 rounded-lg transition duration-200 flex items-center justify-center space-x-2"
        >
          {loading ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              <span>מנתח...</span>
            </>
          ) : (
            <>
              <span>🧠</span>
              <span>הפעל ניתוח AI מתקדם</span>
            </>
          )}
        </button>
      </div>

      {/* Analysis Results */}
      {analysis && (
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          {/* Analysis Header */}
          <div className="bg-gradient-to-r from-green-500 to-blue-500 p-4 text-white">
            <div className="flex justify-between items-center">
              <div className="text-right">
                <h3 className="text-lg font-bold">תוצאות ניתוח AI</h3>
                <p className="text-green-100">
                  {analysisType === 'portfolio' ? 'ניתוח תיק השקעות' : 'ניתוח עסקה בודדת'} • {language === 'hebrew' ? 'עברית' : 'English'}
                </p>
              </div>
              <div className="text-left">
                <div className={`px-3 py-1 rounded-full text-sm font-bold ${getRiskColor(analysis.risk_assessment)} bg-white`}>
                  {analysis.risk_assessment} Risk
                </div>
                <p className="text-sm text-green-100 mt-1">
                  רמת ביטחון: {(analysis.confidence_score * 100).toFixed(1)}%
                </p>
              </div>
            </div>
          </div>

          {/* Main Analysis */}
          <div className="p-6">
            <div className="mb-6">
              <h4 className="text-lg font-bold text-gray-900 mb-3 text-right">ניתוח מקצועי</h4>
              <div className="bg-gray-50 rounded-lg p-4 text-right leading-relaxed whitespace-pre-wrap">
                {analysis.analysis_text}
              </div>
            </div>

            {/* Recommendations */}
            {analysis.recommendations && analysis.recommendations.length > 0 && (
              <div className="mb-6">
                <h4 className="text-lg font-bold text-gray-900 mb-3 text-right">המלצות מפורטות</h4>
                <div className="space-y-2">
                  {analysis.recommendations.map((recommendation, index) => (
                    <div key={index} className="flex items-start space-x-3 bg-blue-50 p-3 rounded-lg">
                      <div className="text-right flex-1">
                        <span className="text-blue-800">{recommendation}</span>
                      </div>
                      <div className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold">
                        {index + 1}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Analysis Metadata */}
            <div className="border-t pt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div className="bg-purple-50 p-3 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">{analysis.analysis_type}</div>
                  <div className="text-sm text-purple-800">סוג ניתוח</div>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <div className={`text-2xl font-bold ${getRiskColor(analysis.risk_assessment)}`}>
                    {analysis.risk_assessment}
                  </div>
                  <div className="text-sm text-gray-600">רמת סיכון</div>
                </div>
                <div className="bg-blue-50 p-3 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">
                    {(analysis.confidence_score * 100).toFixed(0)}%
                  </div>
                  <div className="text-sm text-blue-800">דיוק ניתוח</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI Features Info */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg p-6 border border-indigo-200">
        <h3 className="text-lg font-bold text-gray-900 mb-3 text-right">🎯 יכולות סוכן ה-AI</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-right">
          <div>
            <h4 className="font-semibold text-indigo-800 mb-2">ניתוח תיק השקעות</h4>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• הערכת ביצועים כוללת</li>
              <li>• ניתוח פיזור וסיכונים</li>
              <li>• המלצות לשיפור</li>
              <li>• הערכת עיתוי שוק</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-purple-800 mb-2">ניתוח עסקאות בודדות</h4>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• הערכת עיתוי כניסה</li>
              <li>• ניתוח סיכון-תשואה</li>
              <li>• תובנות טכניות</li>
              <li>• לקחים לעסקאות עתידיות</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

// Trade Form Component
const TradeForm = ({ onTradeAdded, editTrade, onTradeUpdated }) => {
  const [formData, setFormData] = useState({
    date: editTrade ? editTrade.date : new Date().toISOString().split('T')[0],
    time: editTrade ? editTrade.time : new Date().toTimeString().split(' ')[0].substring(0, 5),
    asset: editTrade ? editTrade.asset : '',
    quantity: editTrade ? editTrade.quantity : '',
    order_type: editTrade ? editTrade.order_type : 'buy',
    entry_price: editTrade ? editTrade.entry_price : '',
    commission: editTrade ? editTrade.commission : '0',
    currency: editTrade ? editTrade.currency || 'USD' : 'USD',
    strategy_id: editTrade ? editTrade.strategy_id || '' : '',
    product_type: editTrade ? editTrade.product_type || 'stock' : 'stock',
    entry_reason: editTrade ? editTrade.entry_reason : '',
    profit_target: editTrade ? editTrade.profit_target || '' : '',
    stop_loss: editTrade ? editTrade.stop_loss || '' : '',
    target_reasoning: editTrade ? editTrade.target_reasoning || '' : '',
    tradingview_url: editTrade ? editTrade.tradingview_url || '' : '',
    tags: editTrade ? (editTrade.tags || []).join(', ') : '',
    screenshot_urls: editTrade ? editTrade.screenshot_urls || [] : []
  });
  
  const [strategies, setStrategies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploadingScreenshots, setUploadingScreenshots] = useState(false);

  useEffect(() => {
    fetchStrategies();
  }, []);

  const fetchStrategies = async () => {
    try {
      const response = await axios.get(`${API}/strategies`, { withCredentials: true });
      setStrategies(response.data);
    } catch (error) {
      console.error('Error fetching strategies:', error);
    }
  };

  const handleScreenshotUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploadingScreenshots(true);
    const uploadedUrls = [...(formData.screenshot_urls || [])];

    try {
      for (const file of files) {
        const formDataUpload = new FormData();
        formDataUpload.append('file', file);

        const response = await axios.post(`${API}/upload-screenshot`, formDataUpload, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          withCredentials: true
        });

        uploadedUrls.push(response.data.url);
      }

      setFormData({
        ...formData,
        screenshot_urls: uploadedUrls
      });
    } catch (error) {
      console.error('Error uploading screenshots:', error);
      alert('שגיאה בהעלאת התמונות');
    } finally {
      setUploadingScreenshots(false);
    }
  };

  const removeScreenshot = (indexToRemove) => {
    const updatedUrls = formData.screenshot_urls.filter((_, index) => index !== indexToRemove);
    setFormData({
      ...formData,
      screenshot_urls: updatedUrls
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Process and convert data types for backend validation
      const processedData = {
        ...formData,
        // Convert string inputs to proper types
        quantity: parseInt(formData.quantity) || 0,
        entry_price: parseFloat(formData.entry_price) || 0,
        commission: parseFloat(formData.commission) || 0,
        profit_target: formData.profit_target ? parseFloat(formData.profit_target) : null,
        stop_loss: formData.stop_loss ? parseFloat(formData.stop_loss) : null,
        // Process tags
        tags: formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
      };
      
      console.log('📤 Submitting trade data:', processedData);
      
      if (editTrade) {
        const response = await axios.put(`${API}/trades/${editTrade.id}`, processedData, { withCredentials: true });
        console.log('✅ Trade updated successfully:', response.data);
        alert('✅ העסקה עודכנה בהצלחה!');
        onTradeUpdated();
      } else {
        const response = await axios.post(`${API}/trades`, processedData, { withCredentials: true });
        console.log('✅ Trade created successfully:', response.data);
        alert('✅ העסקה נשמרה בהצלחה!');
        onTradeAdded();
        // Reset form
        setFormData({
          date: new Date().toISOString().split('T')[0],
          time: new Date().toTimeString().split(' ')[0].substring(0, 5),
          asset: '',
          quantity: '',
          order_type: 'buy',
          entry_price: '',
          commission: '0',
          currency: 'USD',
          strategy_id: '',
          product_type: 'stock',
          entry_reason: '',
          profit_target: '',
          stop_loss: '',
          target_reasoning: '',
          tradingview_url: '',
          tags: '',
          screenshot_urls: []
        });
      }
    } catch (error) {
      console.error('❌ Error saving trade:', error);
      console.error('Error details:', error.response?.data);
      alert('❌ שגיאה בשמירת העסקה: ' + (error.response?.data?.detail || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <h3 className="text-xl font-bold text-gray-900 mb-4 text-right">
        {editTrade ? 'עריכת עסקה' : 'הוספת עסקה חדשה'}
      </h3>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">תאריך</label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              required
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">שעה</label>
            <input
              type="time"
              name="time"
              value={formData.time}
              onChange={handleChange}
              required
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">נכס/מניה</label>
            <input
              type="text"
              name="asset"
              value={formData.asset}
              onChange={handleChange}
              required
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              placeholder="TEVA"
            />
          </div>
          
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">כמות</label>
            <input
              type="number"
              name="quantity"
              value={formData.quantity}
              onChange={handleChange}
              required
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              placeholder="100"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">סוג פקודה</label>
            <select
              name="order_type"
              value={formData.order_type}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            >
              <option value="buy">קנייה</option>
              <option value="sell">מכירה</option>
            </select>
          </div>

          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">סוג מוצר</label>
            <select
              name="product_type"
              value={formData.product_type}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            >
              <option value="stock">מניה</option>
              <option value="option">אופציה</option>
              <option value="future">פיוצ'ר</option>
              <option value="forex">מט"ח</option>
              <option value="crypto">קריפטו</option>
              <option value="etf">ETF</option>
            </select>
          </div>
          
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">מחיר כניסה</label>
            <div className="relative">
              <input
                type="number"
                name="entry_price"
                value={formData.entry_price}
                onChange={handleChange}
                required
                step="0.01"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right pr-12"
                placeholder="100.50"
              />
              <span className="absolute left-3 top-3 text-gray-500 text-sm">$</span>
            </div>
          </div>
          
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">עמלה</label>
            <div className="relative">
              <input
                type="number"
                name="commission"
                value={formData.commission}
                onChange={handleChange}
                step="0.01"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right pr-12"
                placeholder="5.00"
              />
              <span className="absolute left-3 top-3 text-gray-500 text-sm">$</span>
            </div>
          </div>
        </div>

        {/* Strategy and Additional Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">אסטרטגיה</label>
            <select
              name="strategy_id"
              value={formData.strategy_id}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            >
              <option value="">ללא אסטרטגיה</option>
              {strategies.map((strategy) => (
                <option key={strategy.id} value={strategy.id}>
                  {strategy.name}
                </option>
              ))}
            </select>
          </div>

          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">תגיות (מופרדות בפסיק)</label>
            <input
              type="text"
              name="tags"
              value={formData.tags}
              onChange={handleChange}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              placeholder="דיבידנד, צמיחה, טכני"
            />
          </div>
        </div>
        
        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">סיבת כניסה לעסקה</label>
          <textarea
            name="entry_reason"
            value={formData.entry_reason}
            onChange={handleChange}
            required
            rows={3}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            placeholder="ניתוח טכני - פריצת רמת התנגדות..."
          />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">יעד רווח (₪)</label>
            <input
              type="number"
              name="profit_target"
              value={formData.profit_target}
              onChange={handleChange}
              step="0.01"
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              placeholder="105.00"
            />
          </div>
          
          <div className="text-right">
            <label className="block text-sm font-medium text-gray-700 mb-2">סטופ לוס (₪)</label>
            <input
              type="number"
              name="stop_loss"
              value={formData.stop_loss}
              onChange={handleChange}
              step="0.01"
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              placeholder="95.00"
            />
          </div>
        </div>
        
        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">נימוק לבחירת יעדים</label>
          <textarea
            name="target_reasoning"
            value={formData.target_reasoning}
            onChange={handleChange}
            rows={2}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
            placeholder="יעד בהתבסס על פיבונאצ'י 61.8%..."
          />
        </div>

        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">קישור TradingView</label>
          <input
            type="url"
            name="tradingview_url"
            value={formData.tradingview_url}
            onChange={handleChange}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-left"
            placeholder="https://www.tradingview.com/chart/..."
          />
        </div>

        {/* Screenshot Upload */}
        <div className="text-right">
          <label className="block text-sm font-medium text-gray-700 mb-2">צילומי מסך ניתוח</label>
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleScreenshotUpload}
              className="hidden"
              id="screenshot-upload"
            />
            <label
              htmlFor="screenshot-upload"
              className="cursor-pointer flex flex-col items-center justify-center"
            >
              <div className="text-center">
                <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                  <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p className="mt-2 text-sm text-gray-600">לחץ להעלאת תמונות או גרור לכאן</p>
                <p className="text-xs text-gray-500">PNG, JPG, GIF עד 5MB</p>
              </div>
            </label>
          </div>
          
          {/* Display uploaded images */}
          {formData.screenshot_urls && formData.screenshot_urls.length > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-4">
              {formData.screenshot_urls.map((url, index) => (
                <div key={index} className="relative">
                  <img 
                    src={`${BACKEND_URL}${url}`} 
                    alt={`Screenshot ${index + 1}`}
                    className="h-20 w-20 object-cover rounded-lg border"
                  />
                  <button
                    type="button"
                    onClick={() => removeScreenshot(index)}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full h-6 w-6 flex items-center justify-center text-xs"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white font-semibold py-3 px-6 rounded-lg transition duration-200"
        >
          {loading ? 'שומר...' : (editTrade ? 'עדכן עסקה' : 'הוסף עסקה')}
        </button>
      </form>
    </div>
  );
};

// Trades List Component
const TradesList = ({ trades, onTradeUpdated }) => {
  const { theme } = useTheme();
  const [selectedTrade, setSelectedTrade] = useState(null);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewTrades, setPreviewTrades] = useState([]);
  const [selectedPreviewTrades, setSelectedPreviewTrades] = useState([]);
  const [closeFormData, setCloseFormData] = useState({
    exit_price: '',
    exit_reason: '',
    emotional_score: '',
    emotional_state: '',
    lessons_learned: '',
    management_notes: ''
  });

  const handleCloseTrade = async (trade) => {
    setSelectedTrade(trade);
    setShowCloseModal(true);
    setCloseFormData({
      exit_price: '',
      exit_reason: '',
      emotional_score: '',
      emotional_state: '',
      lessons_learned: '',
      management_notes: ''
    });
  };

  const submitCloseTrade = async () => {
    try {
      await axios.put(`${API}/trades/${selectedTrade.id}`, {
        ...closeFormData,
        status: 'closed'
      }, { withCredentials: true });
      
      setShowCloseModal(false);
      onTradeUpdated();
    } catch (error) {
      console.error('Error closing trade:', error);
      alert('שגיאה בסגירת העסקה');
    }
  };

  const handleImportCSV = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setImporting(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API}/import-trades-preview`, formData, {
        withCredentials: true,
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      const { preview_trades, skipped_count } = response.data;
      
      if (preview_trades.length === 0) {
        alert('❌ לא נמצאו עסקאות תקינות בקובץ');
        return;
      }

      setPreviewTrades(preview_trades);
      setSelectedPreviewTrades(preview_trades.map((_, idx) => idx)); // Select all by default
      setShowPreviewModal(true);
      
      // Reset file input
      event.target.value = '';
    } catch (error) {
      console.error('Error previewing trades:', error);
      alert('❌ שגיאה בקריאת הקובץ: ' + (error.response?.data?.detail || error.message));
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmImport = async () => {
    setImporting(true);
    
    try {
      const tradesToImport = selectedPreviewTrades.map(idx => previewTrades[idx]);
      
      const response = await axios.post(`${API}/import-trades-confirm`, tradesToImport, {
        withCredentials: true
      });

      const { imported_count } = response.data;
      
      alert(`✅ ייבוא הושלם!\n\n✔️ יובאו: ${imported_count} עסקאות`);
      
      setShowPreviewModal(false);
      setPreviewTrades([]);
      setSelectedPreviewTrades([]);
      onTradeUpdated();
      
    } catch (error) {
      console.error('Error importing trades:', error);
      alert('❌ שגיאה בייבוא העסקאות: ' + (error.response?.data?.detail || error.message));
    } finally {
      setImporting(false);
    }
  };

  const toggleTradeSelection = (index) => {
    if (selectedPreviewTrades.includes(index)) {
      setSelectedPreviewTrades(selectedPreviewTrades.filter(i => i !== index));
    } else {
      setSelectedPreviewTrades([...selectedPreviewTrades, index]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedPreviewTrades.length === previewTrades.length) {
      setSelectedPreviewTrades([]);
    } else {
      setSelectedPreviewTrades(previewTrades.map((_, idx) => idx));
    }
  };

  const calculatePortfolioSize = () => {
    return selectedPreviewTrades.reduce((total, idx) => {
      const trade = previewTrades[idx];
      if (trade.status === 'open') {
        return total + trade.total_value;
      }
      return total;
    }, 0);
  };

  const formatPnL = (amount, percent) => {
    if (amount === null || amount === undefined) return 'N/A';
    const color = amount >= 0 ? 'text-green-600' : 'text-red-600';
    return (
      <span className={color}>
        ₪{amount.toFixed(2)} ({percent?.toFixed(2)}%)
      </span>
    );
  };

  return (
    <div className="chart-container">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-3">
          <label className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white px-4 py-2 rounded-lg text-sm transition duration-200 cursor-pointer">
            {importing ? '⏳ מייבא...' : '📥 ייבא עסקאות מ-CSV'}
            <input
              type="file"
              accept=".csv"
              onChange={handleImportCSV}
              disabled={importing}
              className="hidden"
            />
          </label>
          <button className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white px-4 py-2 rounded-lg text-sm transition duration-200">
            🔍 סינון מתקדם
          </button>
        </div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white text-right flex items-center">
          <span className="ml-2">📋</span>
          רשימת עסקאות ({trades.length})
        </h3>
      </div>
      
      <div className="pro-table overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-right">
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">📅 תאריך</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">🏢 נכס</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">🎯 אסטרטגיה</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">↕️ סוג</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">🔢 כמות</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">💲 כניסה</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">💰 P&L</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">📊 סטטוס</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wider">⚡ פעולות</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-600">
            {trades.map((trade) => (
              <tr key={trade.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {trade.date} {trade.time}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <div>
                    <div className="font-medium text-gray-900">{trade.asset}</div>
                    <div className="text-xs text-gray-500">{trade.product_type || 'stock'}</div>
                    {trade.tags && trade.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {trade.tags.map((tag, index) => (
                          <span key={index} className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-800">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {trade.strategy_name ? (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-purple-100 text-purple-800">
                      {trade.strategy_name}
                    </span>
                  ) : (
                    <span className="text-gray-400 text-xs">ללא</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    trade.order_type === 'buy' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {trade.order_type === 'buy' ? 'קנייה' : 'מכירה'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {trade.quantity.toLocaleString()}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  ₪{trade.entry_price.toFixed(2)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {formatPnL(trade.result_amount, trade.result_percent)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    trade.status === 'open' ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {trade.status === 'open' ? 'פתוחה' : 'סגורה'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  <div className="flex space-x-2">
                    {trade.tradingview_url && (
                      <a
                        href={trade.tradingview_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-orange-500 hover:bg-orange-600 text-white px-2 py-1 rounded text-xs transition duration-200"
                      >
                        📈 TradingView
                      </a>
                    )}
                    {trade.status === 'open' && (
                      <button
                        onClick={() => handleCloseTrade(trade)}
                        className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-xs transition duration-200"
                      >
                        סגור עסקה
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {trades.length === 0 && (
        <div className="px-6 py-8 text-center text-gray-500">
          אין עסקאות להצגה
        </div>
      )}
      
      {/* Close Trade Modal */}
      {showCloseModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h4 className="text-lg font-bold text-gray-900 mb-4 text-right">
              סגירת עסקה - {selectedTrade.asset}
            </h4>
            
            <div className="space-y-4">
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 mb-2">מחיר יציאה (₪)</label>
                <input
                  type="number"
                  value={closeFormData.exit_price}
                  onChange={(e) => setCloseFormData({...closeFormData, exit_price: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded-lg text-right"
                  step="0.01"
                  required
                />
              </div>
              
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 mb-2">סיבת סגירה</label>
                <textarea
                  value={closeFormData.exit_reason}
                  onChange={(e) => setCloseFormData({...closeFormData, exit_reason: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded-lg text-right"
                  rows={2}
                  placeholder="הגיע ליעד רווח..."
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="text-right">
                  <label className="block text-sm font-medium text-gray-700 mb-2">ציון רגשי (1-10)</label>
                  <input
                    type="number"
                    value={closeFormData.emotional_score}
                    onChange={(e) => setCloseFormData({...closeFormData, emotional_score: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg text-right"
                    min="1"
                    max="10"
                  />
                </div>
                
                <div className="text-right">
                  <label className="block text-sm font-medium text-gray-700 mb-2">מצב רגשי</label>
                  <select
                    value={closeFormData.emotional_state}
                    onChange={(e) => setCloseFormData({...closeFormData, emotional_state: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg text-right"
                  >
                    <option value="">בחר...</option>
                    <option value="confident">בטוח</option>
                    <option value="stressed">לחוץ</option>
                    <option value="calm">רגוע</option>
                    <option value="fearful">מפוחד</option>
                    <option value="excited">נרגש</option>
                  </select>
                </div>
              </div>
              
              <div className="text-right">
                <label className="block text-sm font-medium text-gray-700 mb-2">לקחים מהעסקה</label>
                <textarea
                  value={closeFormData.lessons_learned}
                  onChange={(e) => setCloseFormData({...closeFormData, lessons_learned: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded-lg text-right"
                  rows={2}
                  placeholder="מה למדתי מהעסקה הזו..."
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={submitCloseTrade}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-lg transition duration-200"
              >
                סגור עסקה
              </button>
              <button
                onClick={() => setShowCloseModal(false)}
                className="flex-1 bg-gray-500 hover:bg-gray-600 text-white py-2 px-4 rounded-lg transition duration-200"
              >
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
};

// Professional Trading Dashboard Component
const AdvancedStatistics = ({ advancedStats }) => {
  const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];
  
  if (!advancedStats) {
    return (
      <div className="min-h-96 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-300">טוען נתוני דשבורד מתקדמים...</p>
        </div>
      </div>
    );
  }

  const { basic_stats, advanced_metrics, breakdowns } = advancedStats;

  // Prepare data for charts
  const monthlyPnlData = breakdowns.monthly_pnl || [];
  
  const assetData = Object.entries(breakdowns.by_asset || {}).map(([asset, data]) => ({
    name: asset,
    pnl: data.pnl,
    trades: data.trades,
    winRate: data.trades > 0 ? (data.wins / data.trades * 100) : 0
  }));

  const dayOfWeekData = Object.entries(breakdowns.by_day_of_week || {}).map(([day, data]) => {
    const dayNames = ['ב', 'ג', 'ד', 'ה', 'ו', 'ש', 'א'];
    return {
      day: dayNames[parseInt(day)] || day,
      pnl: data.pnl,
      trades: data.trades
    };
  });

  const hourlyData = Object.entries(breakdowns.by_hour || {})
    .filter(([hour, data]) => data.trades > 0)
    .map(([hour, data]) => ({
      hour: `${hour}:00`,
      pnl: data.pnl,
      trades: data.trades
    }));

  return (
    <div className="space-y-8">
      {/* Professional KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-8">
        {/* Total P&L Card */}
        <div className={`group relative overflow-hidden rounded-2xl p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl ${
          basic_stats.total_pnl >= 0 
            ? 'bg-gradient-to-br from-emerald-500 via-green-600 to-emerald-700' 
            : 'bg-gradient-to-br from-red-500 via-red-600 to-red-700'
        }`}>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="text-3xl">
                {basic_stats.total_pnl >= 0 ? '💰' : '💸'}
              </div>
              <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                basic_stats.total_pnl >= 0 ? 'bg-green-800/30' : 'bg-red-800/30'
              }`}>
                {basic_stats.total_pnl >= 0 ? '+' : ''}{((basic_stats.total_pnl / 50000) * 100).toFixed(1)}%
              </div>
            </div>
            <h4 className="text-sm font-medium mb-2 opacity-90">Total P&L</h4>
            <p className="text-3xl font-bold mb-1">₪{basic_stats.total_pnl?.toFixed(0)}</p>
            <p className="text-xs opacity-75">Net Profit/Loss</p>
          </div>
          <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        </div>

        {/* Win Rate Card */}
        <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="text-3xl">🎯</div>
              <div className="px-3 py-1 rounded-full bg-blue-800/30 text-xs font-bold">
                {basic_stats.winning_trades}W/{basic_stats.losing_trades}L
              </div>
            </div>
            <h4 className="text-sm font-medium mb-2 opacity-90">Win Rate</h4>
            <p className="text-3xl font-bold mb-1">{basic_stats.win_rate?.toFixed(1)}%</p>
            <p className="text-xs opacity-75">Success Ratio</p>
          </div>
          <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        </div>

        {/* Total Trades Card */}
        <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500 via-purple-600 to-purple-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="text-3xl">📊</div>
              <div className="px-3 py-1 rounded-full bg-purple-800/30 text-xs font-bold">
                {basic_stats.open_trades} Open
              </div>
            </div>
            <h4 className="text-sm font-medium mb-2 opacity-90">Total Trades</h4>
            <p className="text-3xl font-bold mb-1">{basic_stats.total_trades}</p>
            <p className="text-xs opacity-75">All Positions</p>
          </div>
          <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        </div>

        {/* Avg Win/Loss Ratio */}
        <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-500 via-cyan-600 to-cyan-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="text-3xl">⚖️</div>
              <div className="px-3 py-1 rounded-full bg-cyan-800/30 text-xs font-bold">
                Ratio
              </div>
            </div>
            <h4 className="text-sm font-medium mb-2 opacity-90">Avg W/L Ratio</h4>
            <p className="text-3xl font-bold mb-1">{basic_stats.profit_factor?.toFixed(2)}</p>
            <p className="text-xs opacity-75">Risk/Reward</p>
          </div>
          <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        </div>

        {/* Max Drawdown Card */}
        <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 via-orange-600 to-orange-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="text-3xl">📉</div>
              <div className="px-3 py-1 rounded-full bg-orange-800/30 text-xs font-bold">
                -{advanced_metrics.max_drawdown_percent?.toFixed(1)}%
              </div>
            </div>
            <h4 className="text-sm font-medium mb-2 opacity-90">Max Drawdown</h4>
            <p className="text-3xl font-bold mb-1">₪{advanced_metrics.max_drawdown?.toFixed(0)}</p>
            <p className="text-xs opacity-75">Peak to Valley</p>
          </div>
          <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
        </div>
      </div>

      {/* Advanced Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h4 className="text-lg font-semibold text-gray-800 mb-4 text-right">מטריקות מתקדמות</h4>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-green-600 font-bold">₪{advanced_metrics.largest_win?.toFixed(2)}</span>
              <span className="text-sm text-gray-600">רווח גדול ביותר</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-red-600 font-bold">₪{advanced_metrics.largest_loss?.toFixed(2)}</span>
              <span className="text-sm text-gray-600">הפסד גדול ביותר</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-blue-600 font-bold">{advanced_metrics.consecutive_wins}</span>
              <span className="text-sm text-gray-600">ניצחונות רצופים</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-orange-600 font-bold">{advanced_metrics.consecutive_losses}</span>
              <span className="text-sm text-gray-600">הפסדים רצופים</span>
            </div>
          </div>
        </div>

        {/* Monthly P&L Chart */}
        <div className="chart-container col-span-1 md:col-span-2 lg:col-span-3">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full"></div>
              <span className="text-sm text-gray-600 dark:text-gray-300">Equity Curve</span>
            </div>
            <h4 className="text-lg font-semibold text-gray-800 dark:text-white text-right flex items-center">
              <span className="ml-2">📈</span>
              ביצועים חודשיים
            </h4>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={monthlyPnlData}>
              <defs>
                <linearGradient id="pnlGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#667eea" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#764ba2" stopOpacity={0.1}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
              <XAxis 
                dataKey="month" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6b7280', fontSize: 12 }}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6b7280', fontSize: 12 }}
                tickFormatter={(value) => `₪${value.toFixed(0)}`}
              />
              <Tooltip 
                formatter={(value) => [`₪${value.toFixed(2)}`, 'P&L']} 
                contentStyle={{
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  border: 'none',
                  borderRadius: '12px',
                  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
                }}
              />
              <Line 
                type="monotone" 
                dataKey="pnl" 
                stroke="url(#pnlGradient)" 
                strokeWidth={3} 
                dot={{ r: 4, fill: '#667eea', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6, fill: '#667eea' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Professional Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-8">
        {/* Cumulative P&L Chart */}
        <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6 col-span-full">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full"></div>
              <span className="text-sm text-slate-300">Cumulative P&L</span>
              <div className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-medium">
                Equity Curve
              </div>
            </div>
            <h4 className="text-xl font-bold text-slate-100 text-right flex items-center">
              <span className="ml-2">📈</span>
              ביצועים מצטברים
            </h4>
          </div>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={monthlyPnlData}>
              <defs>
                <linearGradient id="pnlGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.05}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
              <XAxis 
                dataKey="month" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                tickFormatter={(value) => `$${value.toFixed(0)}`}
              />
              <Tooltip 
                formatter={(value) => [`$${value.toFixed(2)}`, 'P&L']} 
                contentStyle={{
                  backgroundColor: 'rgba(30, 41, 59, 0.95)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  borderRadius: '12px',
                  color: '#f1f5f9'
                }}
              />
              <Area 
                type="monotone" 
                dataKey="pnl" 
                stroke="#10b981" 
                strokeWidth={3}
                fill="url(#pnlGradient)"
                dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6, fill: '#10b981', stroke: '#fff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Win/Loss Daily Performance */}
        <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-gradient-to-r from-blue-400 to-purple-600 rounded-full"></div>
              <span className="text-sm text-slate-300">Daily P&L</span>
            </div>
            <h4 className="text-lg font-bold text-slate-100 text-right flex items-center">
              <span className="ml-2">📊</span>
              ביצועים יומיים
            </h4>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={dayOfWeekData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.1)" />
              <XAxis 
                dataKey="day" 
                axisLine={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
              />
              <YAxis 
                axisLine={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                tickFormatter={(value) => `$${value.toFixed(0)}`}
              />
              <Tooltip 
                formatter={(value) => [`$${value.toFixed(2)}`, 'P&L']} 
                contentStyle={{
                  backgroundColor: 'rgba(30, 41, 59, 0.95)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  borderRadius: '12px',
                  color: '#f1f5f9'
                }}
              />
              <Bar 
                dataKey="pnl" 
                radius={[4, 4, 0, 0]}
                fill="url(#barGradient)"
              />
              <defs>
                <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.6}/>
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Asset Distribution Pie Chart */}
        <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-gradient-to-r from-yellow-400 to-orange-600 rounded-full"></div>
              <span className="text-sm text-slate-300">Assets</span>
            </div>
            <h4 className="text-lg font-bold text-slate-100 text-right flex items-center">
              <span className="ml-2">🏢</span>
              התפלגות נכסים
            </h4>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={assetData.slice(0, 6)}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={90}
                fill="#8884d8"
                dataKey="trades"
              >
                {assetData.slice(0, 6).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                formatter={(value, name) => [value, 'Trades']}
                contentStyle={{
                  backgroundColor: 'rgba(30, 41, 59, 0.95)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  borderRadius: '12px',
                  color: '#f1f5f9'
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

// Main Dashboard Component
const Dashboard = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [trades, setTrades] = useState([]);
  const [stats, setStats] = useState({});
  const [advancedStats, setAdvancedStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchTrades = async () => {
    try {
      const response = await axios.get(`${API}/trades`, { withCredentials: true });
      setTrades(response.data);
    } catch (error) {
      console.error('Error fetching trades:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API}/stats`, { withCredentials: true });
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchAdvancedStats = async () => {
    try {
      const response = await axios.get(`${API}/stats/advanced`, { withCredentials: true });
      setAdvancedStats(response.data);
    } catch (error) {
      console.error('Error fetching advanced stats:', error);
      // Fallback to basic stats if advanced stats fail
      setAdvancedStats(null);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    await Promise.all([fetchTrades(), fetchStats(), fetchAdvancedStats()]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTradeUpdated = async () => {
    await fetchData();
    // Navigate to trades tab after successful save
    setActiveTab('trades');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">טוען נתונים...</p>
        </div>
      </div>
    );
  }

  const openTrades = trades.filter(trade => trade.status === 'open');
  const closedTrades = trades.filter(trade => trade.status === 'closed');

  return (
    <div className="min-h-screen bg-slate-900 trading-dashboard" dir="rtl" style={{background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'}}>
      {/* Header */}
      <header className="nav-modern border-b dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-lg">📊</span>
                </div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  יומן מסחר מקצועי
                </h1>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition duration-200"
                title={theme === 'light' ? 'עבור למצב לילה' : 'עבור למצב יום'}
              >
                {theme === 'light' ? '🌙' : '☀️'}
              </button>
              
              <div className="text-right">
                <p className="text-sm font-medium text-gray-900 dark:text-white">שלום, {user?.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">מוכן למסחר מקצועי</p>
              </div>
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <button
                onClick={logout}
                className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-4 py-2 rounded-lg text-sm transition duration-200 font-medium"
              >
                התנתק
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="nav-modern border-b dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-2 py-4 overflow-x-auto">
            {[
              { id: 'dashboard', label: '📊 דשבורד', color: 'from-blue-500 to-blue-600' },
              { id: 'add-trade', label: '➕ עסקה חדשה', color: 'from-green-500 to-green-600' },
              { id: 'trades', label: '📈 עסקאות', color: 'from-purple-500 to-purple-600' },
              { id: 'strategies', label: '🎯 אסטרטגיות', color: 'from-indigo-500 to-indigo-600' },
              { id: 'ai-agent', label: '🤖 סוכן AI', color: 'from-pink-500 to-pink-600' },
              { id: 'calculator', label: '🧮 מחשבון', color: 'from-orange-500 to-orange-600' },
              { id: 'settings', label: '⚙️ הגדרות', color: 'from-gray-500 to-gray-600' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`nav-tab whitespace-nowrap ${
                  activeTab === tab.id
                    ? `active bg-gradient-to-r ${tab.color}`
                    : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'dashboard' && (
          <div>
            {advancedStats ? (
              <AdvancedStatistics advancedStats={advancedStats} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="bg-white rounded-lg shadow-lg p-6 text-center">
                  <h4 className="text-lg font-semibold text-gray-900 mb-2">סה"כ עסקאות</h4>
                  <p className="text-3xl font-bold text-blue-600">{stats.total_trades}</p>
                </div>
                <div className="bg-white rounded-lg shadow-lg p-6 text-center">
                  <h4 className="text-lg font-semibold text-gray-900 mb-2">אחוז הצלחה</h4>
                  <p className="text-3xl font-bold text-green-600">{stats.win_rate?.toFixed(1)}%</p>
                </div>
                <div className="bg-white rounded-lg shadow-lg p-6 text-center">
                  <h4 className="text-lg font-semibold text-gray-900 mb-2">רווח כולל</h4>
                  <p className={`text-3xl font-bold ${stats.total_pnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ₪{stats.total_pnl?.toFixed(2)}
                  </p>
                </div>
                <div className="bg-white rounded-lg shadow-lg p-6 text-center">
                  <h4 className="text-lg font-semibold text-gray-900 mb-2">יחס רווח/הפסד</h4>
                  <p className="text-3xl font-bold text-purple-600">{stats.profit_factor?.toFixed(2)}</p>
                </div>
              </div>
            )}
            
            {/* Recent Trades Table */}
            <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6 mt-8">
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center space-x-4">
                  <button className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition duration-200 flex items-center">
                    <span className="mr-2">📤</span>
                    Export Data
                  </button>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                    <span className="text-slate-300 text-sm">Live Updates</span>
                  </div>
                </div>
                <h3 className="text-xl font-bold text-slate-100 text-right flex items-center">
                  <span className="ml-2">📋</span>
                  עסקאות אחרונות ({trades.length})
                </h3>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">Date</th>
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">Symbol</th>
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">Type</th>
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">Entry</th>
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">Exit</th>
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">P&L</th>
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">%</th>
                      <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.slice(0, 8).map((trade, index) => (
                      <tr key={trade.id} className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                        <td className="py-4 px-4 text-slate-200 text-sm">
                          {trade.date}
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center">
                            <div className="text-right">
                              <div className="font-semibold text-slate-100">{trade.asset}</div>
                              {trade.strategy_name && (
                                <div className="text-xs text-purple-400">{trade.strategy_name}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            trade.order_type === 'buy' 
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                              : 'bg-red-500/20 text-red-400 border border-red-500/30'
                          }`}>
                            {trade.order_type === 'buy' ? '📈 BUY' : '📉 SELL'}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-slate-200 font-mono text-sm">
                          ${trade.entry_price?.toFixed(2)}
                        </td>
                        <td className="py-4 px-4 text-slate-200 font-mono text-sm">
                          {trade.exit_price ? `$${trade.exit_price.toFixed(2)}` : '-'}
                        </td>
                        <td className="py-4 px-4">
                          <span className={`font-bold ${
                            trade.result_amount >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}>
                            {trade.result_amount ? `${trade.result_amount >= 0 ? '+' : ''}$${trade.result_amount.toFixed(2)}` : '-'}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className={`text-sm ${
                            trade.result_percent >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}>
                            {trade.result_percent ? `${trade.result_percent >= 0 ? '+' : ''}${trade.result_percent.toFixed(1)}%` : '-'}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center">
                            <div className={`w-2 h-2 rounded-full mr-2 ${
                              trade.status === 'open' ? 'bg-yellow-400' : 'bg-slate-500'
                            }`}></div>
                            <span className={`text-xs font-medium ${
                              trade.status === 'open' ? 'text-yellow-400' : 'text-slate-400'
                            }`}>
                              {trade.status === 'open' ? 'OPEN' : 'CLOSED'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              {trades.length === 0 && (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">📊</div>
                  <p className="text-slate-400 mb-2">No trades yet</p>
                  <p className="text-slate-500 text-sm mb-4">Start by adding your first trade</p>
                  <button
                    onClick={() => setActiveTab('add-trade')}
                    className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition duration-200"
                  >
                    Add First Trade
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        
        {activeTab === 'add-trade' && (
          <TradeForm onTradeAdded={handleTradeUpdated} />
        )}
        
        {activeTab === 'trades' && (
          <TradesList trades={trades} onTradeUpdated={handleTradeUpdated} />
        )}
        
        {activeTab === 'strategies' && (
          <StrategyManager />
        )}
        
        {activeTab === 'calculator' && (
          <PositionSizeCalculator />
        )}
        
        {activeTab === 'strategies' && (
          <StrategyManager />
        )}
        
        {activeTab === 'ai-agent' && (
          <AIAgent />
        )}
        
        {activeTab === 'settings' && (
          <SettingsPanel />
        )}
        
        {activeTab === 'ai-agent' && (
          <AIAgent />
        )}
      </main>
    </div>
  );
};

// Loading Component
const LoadingScreen = () => {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">טוען...</p>
      </div>
    </div>
  );
};

// Main App Component
function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

const AppContent = () => {
  const { user, loading } = useAuth();
  const { fetchSettings } = useTheme();

  useEffect(() => {
    if (user) {
      fetchSettings();
    }
  }, [user]);

  if (loading) {
    return <LoadingScreen />;
  }

  return user ? <Dashboard /> : <LoginPage />;
};

export default App;
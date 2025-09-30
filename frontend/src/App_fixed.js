import React, { useState, useEffect, createContext, useContext } from 'react';
import './App.css';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Simple Login Component
const LoginPage = () => {
  const handleLogin = () => {
    const redirectUrl = `${window.location.origin}/dashboard`;
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen" style={{background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'}} dir="rtl">
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-8 w-full max-w-md text-center">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-100 mb-2">יומן מסחר מקצועי</h1>
            <h2 className="text-xl font-semibold text-blue-400 mb-4">Professional Trading Journal</h2>
            <p className="text-slate-300">נהל את העסקאות שלך בצורה מקצועית ושפר את הביצועים</p>
          </div>
          
          <button
            onClick={handleLogin}
            className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold py-3 px-6 rounded-lg transition duration-200 flex items-center justify-center space-x-2"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>התחבר עם Google</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// Simple Dashboard Component
const Dashboard = () => {
  return (
    <div className="min-h-screen" style={{background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'}} dir="rtl">
      <div className="p-8">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl font-bold text-slate-100 mb-8 text-center">
            🚀 דשבורד יומן מסחר מקצועי
          </h1>
          
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-8">
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 via-green-600 to-emerald-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-3xl">💰</div>
                  <div className="px-3 py-1 rounded-full bg-green-800/30 text-xs font-bold">+12.5%</div>
                </div>
                <h4 className="text-sm font-medium mb-2 opacity-90">Total P&L</h4>
                <p className="text-3xl font-bold mb-1">$12,450</p>
                <p className="text-xs opacity-75">Net Profit</p>
              </div>
            </div>

            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-3xl">🎯</div>
                  <div className="px-3 py-1 rounded-full bg-blue-800/30 text-xs font-bold">23W/7L</div>
                </div>
                <h4 className="text-sm font-medium mb-2 opacity-90">Win Rate</h4>
                <p className="text-3xl font-bold mb-1">76.7%</p>
                <p className="text-xs opacity-75">Success Ratio</p>
              </div>
            </div>

            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500 via-purple-600 to-purple-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-3xl">📊</div>
                  <div className="px-3 py-1 rounded-full bg-purple-800/30 text-xs font-bold">3 Open</div>
                </div>
                <h4 className="text-sm font-medium mb-2 opacity-90">Total Trades</h4>
                <p className="text-3xl font-bold mb-1">30</p>
                <p className="text-xs opacity-75">All Positions</p>
              </div>
            </div>

            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-500 via-cyan-600 to-cyan-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-3xl">⚖️</div>
                  <div className="px-3 py-1 rounded-full bg-cyan-800/30 text-xs font-bold">Ratio</div>
                </div>
                <h4 className="text-sm font-medium mb-2 opacity-90">R:R Ratio</h4>
                <p className="text-3xl font-bold mb-1">2.14</p>
                <p className="text-xs opacity-75">Risk/Reward</p>
              </div>
            </div>

            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 via-orange-600 to-orange-700 p-6 text-white transition-all duration-300 hover:scale-105 hover:shadow-2xl">
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-3xl">📉</div>
                  <div className="px-3 py-1 rounded-full bg-orange-800/30 text-xs font-bold">-2.1%</div>
                </div>
                <h4 className="text-sm font-medium mb-2 opacity-90">Max Drawdown</h4>
                <p className="text-3xl font-bold mb-1">$1,250</p>
                <p className="text-xs opacity-75">Peak to Valley</p>
              </div>
            </div>
          </div>

          {/* Recent Trades Table */}
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6">
            <div className="flex justify-between items-center mb-6">
              <button className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition duration-200">
                📤 Export Data
              </button>
              <h3 className="text-xl font-bold text-slate-100 text-right flex items-center">
                <span className="ml-2">📋</span>
                עסקאות אחרונות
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
                    <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">P&L</th>
                    <th className="text-right py-4 px-4 text-slate-300 font-semibold text-sm">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                    <td className="py-4 px-4 text-slate-200 text-sm">2024-01-15</td>
                    <td className="py-4 px-4 font-semibold text-slate-100">AAPL</td>
                    <td className="py-4 px-4">
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        📈 BUY
                      </span>
                    </td>
                    <td className="py-4 px-4 text-slate-200 font-mono text-sm">$185.50</td>
                    <td className="py-4 px-4">
                      <span className="font-bold text-emerald-400">+$1,250</span>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-xs font-medium text-slate-400">CLOSED</span>
                    </td>
                  </tr>
                  <tr className="border-b border-slate-700/50 hover:bg-slate-700/30 transition-colors">
                    <td className="py-4 px-4 text-slate-200 text-sm">2024-01-14</td>
                    <td className="py-4 px-4 font-semibold text-slate-100">TSLA</td>
                    <td className="py-4 px-4">
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30">
                        📉 SELL
                      </span>
                    </td>
                    <td className="py-4 px-4 text-slate-200 font-mono text-sm">$245.80</td>
                    <td className="py-4 px-4">
                      <span className="font-bold text-red-400">-$450</span>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-xs font-medium text-slate-400">CLOSED</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main App
function App() {
  return <Dashboard />;
}

export default App;
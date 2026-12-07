import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AnimalsPage } from './pages/AnimalsPage';
import { AnimalDetailPage } from './pages/AnimalDetailPage';
import { BreedIdentificationPage } from './pages/BreedIdentificationPage';
import { HealthDiseasePage } from './pages/HealthDiseasePage';
import { AIInsightsPage } from './pages/AIInsightsPage';
import { AlertsPage } from './pages/AlertsPage';
import { MilkProductionPage } from './pages/MilkProductionPage';
import { VeterinarianPage } from './pages/VeterinarianPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { Layout } from './components/common/Layout';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Routes */}
          <Route path="/" element={<LoginPage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Authenticated SaaS Platform Shell Routes */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/animals" element={<AnimalsPage />} />
            <Route path="/animals/:id" element={<AnimalDetailPage />} />
            <Route path="/breed-identification" element={<BreedIdentificationPage />} />
            <Route path="/health" element={<HealthDiseasePage />} />
            <Route path="/ai-insights" element={<AIInsightsPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/milk-production" element={<MilkProductionPage />} />
            <Route
              path="/veterinarian"
              element={
                <ProtectedRoute allowedRoles={['VETERINARIAN', 'ADMIN']}>
                  <VeterinarianPage />
                </ProtectedRoute>
              }
            />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          {/* Fallback Redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;

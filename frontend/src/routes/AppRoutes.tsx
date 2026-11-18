import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute } from './ProtectedRoute';
import { PermissionRoute } from './PermissionRoute';
import { LoginPage } from '../modules/auth/LoginPage';
import { RegisterPage } from '../modules/auth/RegisterPage';
import { ForgotPasswordPage } from '../modules/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../modules/auth/ResetPasswordPage';
import { GoogleSheetsCallbackPage } from '../modules/automation/components/GoogleSheetsCallbackPage';
import { DashboardPage } from '../modules/dashboard/DashboardPage';
import { InboxPage } from '../modules/inbox/InboxPage';
import { ContactsPage } from '../modules/contacts/ContactsPage';
import { EngagementPage } from '../modules/engagement/EngagementPage';
import { AutomationPage } from '../modules/automation/AutomationPage';
import { AnalyticsPage } from '../modules/analytics/AnalyticsPage';
import { AdsResponsesPage } from '../modules/ads-responses/AdsResponsesPage';
import { SettingsPage } from '../modules/settings/SettingsPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/google-sheets-callback" element={<GoogleSheetsCallbackPage />} />

      {/* Protected SaaS App Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route
            path="/"
            element={
              <PermissionRoute permission="overview">
                <DashboardPage />
              </PermissionRoute>
            }
          />
          <Route
            path="/inbox"
            element={
              <PermissionRoute permission="inbox">
                <InboxPage />
              </PermissionRoute>
            }
          />
          <Route
            path="/contacts"
            element={
              <PermissionRoute permission="contacts">
                <ContactsPage />
              </PermissionRoute>
            }
          />
          <Route
            path="/engagement"
            element={
              <PermissionRoute permission="engagement">
                <EngagementPage />
              </PermissionRoute>
            }
          />
          <Route
            path="/automation"
            element={
              <PermissionRoute permission="automation">
                <AutomationPage />
              </PermissionRoute>
            }
          />
          <Route
            path="/ads-responses"
            element={
              <PermissionRoute permission="ads_responses">
                <AdsResponsesPage />
              </PermissionRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <PermissionRoute permission="analytics">
                <AnalyticsPage />
              </PermissionRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <PermissionRoute permission="settings">
                <SettingsPage />
              </PermissionRoute>
            }
          />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};


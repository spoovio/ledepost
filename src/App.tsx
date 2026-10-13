import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense } from "react";
import FeedPage from "./pages/FeedPage";

// Pages other than the feed load on demand, so the first visit downloads less JavaScript.
const SearchPage = lazy(() => import("./pages/SearchPage"));
const SavedPage = lazy(() => import("./pages/SavedPage"));
const NewsroomPage = lazy(() => import("./pages/NewsroomPage"));
const PublicProfilePage = lazy(() => import("./pages/PublicProfilePage"));
const MustReadPage = lazy(() => import("./pages/MustReadPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const ClaimPage = lazy(() => import("./pages/ClaimPage"));
const NewsroomAdminPage = lazy(() => import("./pages/NewsroomAdminPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const UnsubscribePage = lazy(() => import("./pages/UnsubscribePage"));

import BottomNav from "./components/BottomNav";
import DesktopTopBar from "./components/DesktopTopBar";
import SwipeNavigator from "./components/SwipeNavigator";
import PrototypeBanner from "./components/PrototypeBanner";


import { AuthProvider } from "./hooks/useAuth";
import { UserDataProvider } from "./hooks/useUserData";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <UserDataProvider>
            <PrototypeBanner />
            <DesktopTopBar />
            <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<FeedPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/saved" element={<SavedPage />} />
              <Route path="/newsroom/:id" element={<NewsroomPage />} />
              <Route path="/u/:username" element={<PublicProfilePage />} />
              <Route path="/must-read" element={<MustReadPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/claim" element={<ClaimPage />} />
              <Route path="/newsroom-admin" element={<NewsroomAdminPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
            <BottomNav />
            <SwipeNavigator />
            
          </UserDataProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

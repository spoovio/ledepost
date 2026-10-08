import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import FeedPage from "./pages/FeedPage";
import SearchPage from "./pages/SearchPage";
import SavedPage from "./pages/SavedPage";
import NewsroomPage from "./pages/NewsroomPage";
import ProfilePage from "./pages/ProfilePage";
import AboutPage from "./pages/AboutPage";
import AuthPage from "./pages/AuthPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ClaimPage from "./pages/ClaimPage";
import NewsroomAdminPage from "./pages/NewsroomAdminPage";
import AdminPage from "./pages/AdminPage";
import NotFound from "./pages/NotFound";
import UnsubscribePage from "./pages/UnsubscribePage";
import BottomNav from "./components/BottomNav";
import DesktopTopBar from "./components/DesktopTopBar";
import SwipeNavigator from "./components/SwipeNavigator";
import WelcomeModal from "./components/WelcomeModal";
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
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <UserDataProvider>
            <PrototypeBanner />
            <DesktopTopBar />
            <Routes>
              <Route path="/" element={<FeedPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/saved" element={<SavedPage />} />
              <Route path="/newsroom/:id" element={<NewsroomPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/claim" element={<ClaimPage />} />
              <Route path="/newsroom-admin" element={<NewsroomAdminPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/unsubscribe" element={<UnsubscribePage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <BottomNav />
            <SwipeNavigator />
            <WelcomeModal />
            
          </UserDataProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

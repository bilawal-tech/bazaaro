import {
  Routes,
  Route,
  BrowserRouter,
} from "react-router-dom";
import { Toaster } from 'react-hot-toast';

//layout components
import Navbar from "./components/common/Navbar";
import Footer from "./components/common/Footer";
import Toast from "./components/common/Toast";
import ScrollToTop from "./components/common/ScrollToTop";
import PageViewTracker from "./components/common/PageViewTracker";
import ProtectedRoute from "./components/common/ProtectedRoute";
import TopProgress from "./components/common/TopProgress";
import BackToTop from "./components/common/BackToTop";
import CookieBanner from "./components/common/CookieBanner";
import ContactButton from "./components/common/ContactButton";
import { ThemeProvider } from "./theme/ThemeContext";

//pages
import HomePage from "./pages/shop/HomePage";
import ShopPage from "./pages/shop/ShopPage";
import DealsPage from "./pages/shop/DealsPage";
import DepartmentPage from "./pages/shop/DepartmentPage";
import ProductDetailPage from "./pages/shop/ProductDetailPage";
import CartPage from "./pages/cart/CartPage";
import CheckoutPage from "./pages/order/CheckoutPage";
import PaymentPage from "./pages/order/PaymentPage";
import OrderHistoryPage from "./pages/order/OrderHistoryPage";
import OrderDetailPage from "./pages/order/OrderDetailPage";
import ProfilePage from "./pages/auth/ProfilePage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProducts from "./pages/admin/AdminProducts";
import CreateProductPage from "./pages/admin/createProductPage"; 
import AdminOrders from "./pages/admin/AdminOrders";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminRiders from "./pages/admin/AdminRiders";
import RiderHome from "./pages/rider/RiderHome";
import NotFoundPage from "./pages/NotFoundPage";

function App() {
  return (
    <>
    <Toaster
      position="top-right"
      containerStyle={{ top: 76 }}
      toastOptions={{
        duration: 3000,
        style: {
          background: 'rgb(var(--paper))',
          color: 'rgb(var(--ink))',
          border: '1px solid rgb(var(--line))',
          borderRadius: '12px',
          boxShadow: '0 8px 24px rgb(var(--shadow) / 0.16)',
          fontSize: '14px',
          fontWeight: 500,
          padding: '12px 14px',
          maxWidth: '360px',
        },
        success: { iconTheme: { primary: 'rgb(var(--brand-800))', secondary: 'rgb(var(--on-brand))' } },
        error:   { iconTheme: { primary: '#DC2626', secondary: '#fff' }, duration: 4000 },
      }}
    />
      <BrowserRouter>
       <ThemeProvider>
        {/* layout: navbar, toasts */}
        <TopProgress />
        <ScrollToTop />
        <PageViewTracker />
        <Toast />
        <Navbar />
        {/* layout: navbar, toasts */}

        <main className="min-h-screen bg-surface">
          <Routes>
            {/* Public Routes */}
             <Route path="/" element={<HomePage />} />
             <Route path="/shop" element={<ShopPage />} /> 
            <Route path="/deals" element={<DealsPage />} />
            <Route path="/department/:slug" element={<DepartmentPage />} />
            <Route path="/product/:id" element={<ProductDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
             <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
            {/* Public Routes */}

            {/* ── Protected Routes ────────────── */}
            <Route element={<ProtectedRoute />}>
               <Route path="/cart" element={<CartPage />} /> 
              <Route path="/checkout" element={<CheckoutPage />} /> 
              <Route path="/pay/:orderId" element={<PaymentPage />} />
              <Route path="/orders" element={<OrderHistoryPage />} /> 
              <Route path="/orders/:id" element={<OrderDetailPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
            {/* ── Protected Routes ────────────── */}


            {/* admin only */}
            <Route element={<ProtectedRoute adminOnly={true} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/products" element={<AdminProducts />} /> 
              <Route path="/admin/products/create" element={<CreateProductPage />} /> 
              <Route path="/admin/products/:id/edit" element={<CreateProductPage />} />
              <Route path="/admin/orders" element={<AdminOrders />} />
              <Route path="/admin/users" element={<AdminUsers />} /> 
              <Route path="/admin/riders" element={<AdminRiders />} />
            </Route>

            {/* ── Rider Routes ────────────── */}
            <Route element={<ProtectedRoute roles={["rider"]} />}>
              <Route path="/rider" element={<RiderHome />} />
            </Route>
            {/* admin only */}



            {/* on error */}
            {/* any undefined url is pass in star * path */}
            <Route path="*" element={<NotFoundPage />} />

          </Routes>
        </main>
        <Footer/>
        <BackToTop />
        <ContactButton />
        <CookieBanner />
       </ThemeProvider>
      </BrowserRouter>
    </>
  );
}

export default App;
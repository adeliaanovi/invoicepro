
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// Public Pages
import Login from "../pages/Login";
import Register from "../pages/Register";
import GoogleCallback from "../pages/GoogleCallback";
import LandingPage from "../pages/landing/LandingPage";

// User Pages
import Dashboard from "../pages/dashboard/Dashboard";
import Customers from "../pages/customers/Customers";
import Products from "../pages/products/Products";
import Invoices from "../pages/invoices/Invoices";
import CreateInvoice from "../pages/invoices/CreateInvoice";
import InvoiceDetail from "../pages/invoices/InvoiceDetail";
import Templates from "../pages/templates/Templates";
import Company from "../pages/company/Company";
import Taxes from "../pages/company/Taxes";
import Subscription from "../pages/subscription/Subscription";
import AppearanceSettings from "../components/AppearanceSettings";

// Layout & Route Protection
import ProtectedRoute from "./ProtectedRoute";
import AdminRoute from "./AdminRoute";
import MainLayout from "../layouts/MainLayout";
import AdminLayout from "../pages/AdminLayout";

// Admin Pages
import AdminDashboard from "../pages/AdminDashboard";
import AdminUsers from "../pages/AdminUsers";
import AdminInvoices from "../pages/AdminInvoices";
import AdminPayments from "../pages/AdminPayments";
import AdminPlans from "../pages/AdminPlans";
import AdminSubscriptions from "../pages/AdminSubscriptions";

//customer pages
import PaymentFinish from "../pages/PaymentFinish";
import PaymentHistory from "../pages/PaymentHistory";

import RecurringPayments from "../pages/RecurringPayments";
import FinancialReports from "../pages/FinancialReports";

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* PUBLIC ROUTES */}
        <Route
          path="/"
          element={<LandingPage />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/auth/google/callback"
          element={<GoogleCallback />}
        />

        {/* ADMIN ROUTES */}
        <Route
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route
            path="/admin"
            element={<AdminDashboard />}
          />

          <Route
            path="/admin/users"
            element={<AdminUsers />}
          />

          <Route
            path="/admin/invoices"
            element={<AdminInvoices />}
          />

          <Route
            path="/admin/payments"
            element={<AdminPayments />}
          />

          <Route
            path="/admin/plans"
            element={<AdminPlans />}
          />

          <Route
            path="/admin/subscriptions"
            element={<AdminSubscriptions />}
          />

          <Route
            path="/admin/appearance"
            element={<AppearanceSettings />}
          />
        </Route>

        <Route
          path="/payment/finish"
          element={<PaymentFinish />}
      />

        {/* USER PROTECTED ROUTES */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }

        >
          <Route
            path="/dashboard"
            element={<Dashboard />}
          />
           {/* Expense Management */}



<Route
    path="/financial-reports"
    element={<FinancialReports />}
/>

<Route
    path="/profit-loss"
    element={
        <Navigate
            to="/financial-reports"
            replace
        />
    }
/>

          <Route
            path="/payments"
            element={<PaymentHistory />}
          />

          <Route
            path="/customers"
            element={<Customers />}
          />

          <Route
            path="/products"
            element={<Products />}
          />

          <Route
            path="/invoices"
            element={<Invoices />}
          />

          <Route
            path="/invoices/create"
            element={<CreateInvoice />}
          />

          <Route
            path="/invoices/:id/edit"
            element={<CreateInvoice />}
          />

          <Route
            path="/invoices/:id"
            element={<InvoiceDetail />}
          />

          <Route
            path="/recurring"
            element={<RecurringPayments />}
          />

          <Route
            path="/templates"
            element={<Templates />}
          />

          <Route
    path="/company"
    element={<Company />}
/>

<Route
    path="/taxes"
    element={<Taxes />}
/>

<Route
    path="/subscription"
    element={<Subscription />}
/>

          {/* APPEARANCE / CUSTOM THEME */}
          <Route
            path="/appearance"
            element={<AppearanceSettings />}
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

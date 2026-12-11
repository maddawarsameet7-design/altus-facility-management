import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { requestApi, reviewApi, resolveApiBaseUrl } from './utils/api';
import { fetchAndApplyConfigBundle } from './utils/configBundle';
import useStore from './store/useStore';
import { 
  Home,
  Briefcase,
  UserCircle,
  BarChart3,
  LogOut,
  PlusCircle,
  FileText,
  Zap,
  Droplets,
  Trash2,
  Shield,
  Sparkles
} from 'lucide-react';

const Dashboard = lazy(() => import('./components/Dashboard'));
const MemberTickets = lazy(() => import('./components/MemberTickets'));
const BookingWizard = lazy(() => import('./components/BookingWizard'));
const WorkerVerification = lazy(() => import('./components/WorkerVerification'));
const AdminAnalytics = lazy(() => import('./components/AdminAnalytics'));
import LoginRegistration from './components/LoginRegistration';
const WorkerPortal = lazy(() => import('./components/WorkerPortal'));
const SupervisorConsole = lazy(() => import('./components/SupervisorConsole'));
const ChairmanPortal = lazy(() => import('./components/ChairmanPortal'));
const BillingPortal = lazy(() => import('./components/BillingPortal'));
const AuditorPortal = lazy(() => import('./components/AuditorPortal'));
const CoverageFloorBoard = lazy(() => import('./components/CoverageFloorBoard'));
const PosPortal = lazy(() => import('./components/PosPortal'));
import { getTerms } from './utils/terminology';
const JoinSocietyModal = lazy(() => import('./components/JoinSocietyModal'));
const ReviewModal = lazy(() => import('./components/ReviewModal'));
const ChatWindow = lazy(() => import('./components/ChatWindow'));
const PaymentCheckout = lazy(() => import('./components/PaymentCheckout'));
const TrackingMap = lazy(() => import('./components/TrackingMap'));
const NotificationCenter = lazy(() => import('./components/NotificationCenter'));
const ProductTour = lazy(() => import('./components/ProductTour'));
import { AppShell } from './components/ocean/AppShell';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Bell, Sun, Moon, Building2 } from 'lucide-react';
import altsanLogo from './assets/altsan-logo.png';
import './tokens/tokens.css';
import './components/ocean/Ocean.css';
import './App.css';

// New Mobile-First Floating Pill Navigation Item
const BottomNavLink = ({ to, icon: Icon, onClick }) => {
  const location = useLocation();
  const isActive = location.pathname === to;
  
  if (onClick) {
    return (
      <button onClick={onClick} className={`bottom-nav-item ${isActive ? 'active' : ''}`}>
        <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
      </button>
    );
  }

  return (
    <Link to={to} className={`bottom-nav-item ${isActive ? 'active' : ''}`}>
      <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
      {isActive && <div className="nav-active-dot" />}
    </Link>
  );
};

const getIconForCategory = (name) => {
  const map = {
    'Housekeeping': { icon: Sparkles, color: 'var(--accent-green)' },
    'Security Guard': { icon: Shield, color: 'var(--accent-blue)' },
    'Electrician': { icon: Zap, color: 'var(--accent-orange)' },
    'Plumber': { icon: Droplets, color: 'var(--accent-blue)' },
    'Gardening': { icon: Sparkles, color: 'var(--accent-green)' }
  };
  return map[name] || { icon: FileText, color: '#666' };
};

const MainLayout = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('altsan_token'));
  const [currentRole, setCurrentRole] = useState(localStorage.getItem('altsan_role') || 'member');
  const [currentUser, setCurrentUser] = useState(localStorage.getItem('altsan_user') || null);
  const navigate = useNavigate();

  // Consume Global State
  const { 
    requests: globalRequests, 
    setRequests,
    currentSociety,
    societies,
    setCurrentSociety,
    fetchUserSocieties
  } = useStore();

  const [showReviewFor, setShowReviewFor] = useState(null);
  const [activeChat, setActiveChat] = useState(null);
  const [activeCheckout, setActiveCheckout] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [configBanner, setConfigBanner] = useState(null);
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    fetchAndApplyConfigBundle({
      apiBaseUrl: resolveApiBaseUrl(),
      clientType: currentSociety?.client_type || '',
      societyId: currentSociety?.id || '',
    }).then((res) => setConfigBanner(res?.banner || null));
  }, [currentSociety?.id, currentSociety?.client_type]);

  const fetchRequests = useCallback(async () => {
    try {
      console.log("Fetching service requests...");
      const response = await requestApi.getAll(currentSociety?.id);
      
      const rawData = Array.isArray(response.data) ? response.data : (response.data?.results || []);

      const mapped = rawData.map(req => {
        const catName = req.category?.name || 'Unknown';
        const style = getIconForCategory(catName);
        
        let progress = 0;
        if (req.status === 'Investigating') progress = 30;
        else if (req.status === 'In Progress') progress = 60;
        else if (req.status === 'Resolved') progress = 100;

        // Extract primary worker from assignments
        const primaryAssignment = req.assignments?.find(a => a.status === 'ACCEPTED') || req.assignments?.[0];
        const assignedWorker = primaryAssignment ? {
          id: primaryAssignment.worker.id,
          name: primaryAssignment.worker.user.username,
          phone: primaryAssignment.worker.phone,
          rating: primaryAssignment.worker.average_rating || 4.5,
          location: { lat: primaryAssignment.worker.current_lat, lng: primaryAssignment.worker.current_lng }
        } : null;

        return {
          ...req,
          service: catName,
          reporter: req.reporter?.username || 'System',
          time: 'Active',
          icon: style.icon,
          color: style.color,
          progress: progress,
          cost: req.total_amount ? `₹${req.total_amount}` : 'Pending',
          worker: assignedWorker
        };
      });
      
      setRequests(mapped);
    } catch (err) {
      console.error("API Fetch Error:", err);
    }
  }, [setRequests, currentSociety?.id]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchRequests();
      if (fetchUserSocieties) fetchUserSocieties();
      const interval = setInterval(fetchRequests, 10000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, fetchRequests, fetchUserSocieties, currentSociety?.id]);

  const updateRequestStatus = async (id, newStatus) => {
    try {
      await requestApi.updateStatus(id, newStatus);
      fetchRequests();
    } catch (err) {
      console.error("Status Update Failed:", err);
    }
  };

  const handleBookingSuccess = async (serviceData) => {
    try {
      await requestApi.create({
        category_id: serviceData.id,
        location: "Resident Block A",
        issue: "Standard facility request from mobile",
        priority: "Normal"
      });
      fetchRequests();
      navigate('/');
    } catch (err) {
      console.error("Booking Error:", err);
      alert("Failed to create booking: " + (err.response?.data?.error || err.message));
    }
  };

  const handleLoginSuccess = (payload) => {
    // Normalize role to lowercase for consistent UI logic
    const normalizedRole = payload.role.toLowerCase();
    
    setIsAuthenticated(true);
    setCurrentRole(normalizedRole);
    setCurrentUser(payload.username);
    
    localStorage.setItem('altsan_role', normalizedRole);
    localStorage.setItem('altsan_user', payload.username);
    
    if (normalizedRole === 'worker') navigate('/worker');
    else if (normalizedRole === 'supervisor') navigate('/supervisor');
    else if (normalizedRole === 'chairman' || normalizedRole === 'client_admin') navigate('/chairman');
    else if (normalizedRole === 'billing_contact') navigate('/billing');
    else if (normalizedRole === 'auditor') navigate('/auditor');
    else if (normalizedRole === 'site_manager') navigate('/board');
    else navigate('/');
  };

  const handleReviewSubmit = async (reviewData) => {
    try {
      await reviewApi.create(reviewData);
      setShowReviewFor(null);
      fetchRequests();
    } catch (err) {
      console.error("Review Submission Error:", err);
    }
  };

  const handleSignOut = (e) => {
    if(e) e.preventDefault();
    localStorage.clear();
    setIsAuthenticated(false);
    setCurrentRole('member');
    setCurrentUser(null);
    navigate('/login');
  };

  const handleSendMessage = async (content) => {
    if (!activeChat) return;
    try {
      await requestApi.sendMessage(activeChat.id, content);
      fetchRequests(); // Refresh to see the new message
    } catch (err) {
      console.error("Message Error:", err);
    }
  };

  const handlePaymentSuccess = async (txData) => {
    if (!activeCheckout) return;
    try {
      await requestApi.processPayment(activeCheckout.id, txData.amount);
      setActiveCheckout(null);
      fetchRequests();
    } catch (err) {
      console.error("Payment Confirmation Error:", err);
    }
  };

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="*" element={<LoginRegistration onLoginSuccess={handleLoginSuccess} />} />
      </Routes>
    );
  }

  const location = useLocation();
  const terms = getTerms(currentSociety?.client_type || 'SOCIETY', 'en');

  const getNavItemsForRole = (role) => {
    switch (role) {
      case 'supervisor':
        return [
          { path: '/supervisor', label: 'Today Board', icon: Home },
          { path: '/board', label: terms.coverage_board, icon: BarChart3 },
          { path: '/admin/verification', label: 'Staff Verification', icon: UserCircle },
          { path: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
          { path: '/tracking', label: 'Site Tracking', icon: Briefcase }
        ];
      case 'chairman':
      case 'client_admin':
        return [
          { path: '/chairman', label: `${terms.client} Overview`, icon: Shield },
          { path: '/board', label: terms.coverage_board, icon: BarChart3 },
          { path: '/billing', label: 'Billing & Cost Centres', icon: FileText },
          { path: '/auditor', label: terms.report, icon: FileText },
          { path: '/', label: 'Operations Feed', icon: Home },
          { path: '/tickets', label: terms.complaint, icon: FileText }
        ];
      case 'site_manager':
        return [
          { path: '/board', label: terms.coverage_board, icon: BarChart3 },
          { path: '/', label: 'Operations Feed', icon: Home },
          { path: '/tickets', label: terms.complaint, icon: FileText }
        ];
      case 'billing_contact':
        return [
          { path: '/billing', label: 'Invoices & Cost Centres', icon: FileText }
        ];
      case 'auditor':
        return [
          { path: '/auditor', label: terms.report, icon: FileText },
          { path: '/board', label: terms.coverage_board, icon: BarChart3 }
        ];
      case 'worker':
        return [
          { path: '/worker', label: 'Active Tasks', icon: Briefcase },
          { path: '/tracking', label: 'Site Location', icon: Home }
        ];
      case 'department_head':
      case 'member':
      default:
        return [
          { path: '/', label: `${terms.requester} Home`, icon: Home },
          { path: '/book', label: 'Book Service', icon: PlusCircle },
          { path: '/tickets', label: terms.complaint, icon: FileText }
        ];
    }
  };

  const navItems = getNavItemsForRole(currentRole);

  return (
    <AppShell
      currentRole={currentRole}
      currentUser={currentUser || 'User'}
      currentSociety={currentSociety}
      societies={societies}
      onSelectSociety={(soc) => {
        setCurrentSociety(soc);
        fetchRequests();
      }}
      onOpenJoinModal={() => setShowJoinModal(true)}
      navItems={navItems}
      activePath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onSignOut={handleSignOut}
      onToggleTheme={toggleTheme}
      onRoleChange={(newRole) => {
        const normalized = newRole.toLowerCase();
        setCurrentRole(normalized);
        localStorage.setItem('altsan_role', normalized);
        if (normalized === 'supervisor') navigate('/supervisor');
        else if (normalized === 'chairman') navigate('/chairman');
        else if (normalized === 'worker') navigate('/worker');
        else navigate('/');
      }}
      isDark={isDark}
      sidebarVariant="themed"
    >
      {configBanner?.active && (
        <div
          role="status"
          style={{
            margin: '0 0 12px',
            padding: '10px 14px',
            borderRadius: 10,
            background: 'var(--bg-surface, #ffffff)',
            border: '1px solid var(--border-subtle, #e2e8f0)',
            color: 'var(--text-primary, #0f172a)',
            fontSize: 13,
          }}
        >
          <strong>{configBanner.title_en}</strong>
          {configBanner.markdown_en ? ` — ${configBanner.markdown_en}` : ''}
        </div>
      )}
      <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading workspace...</div>}>
      <Routes>
        <Route 
          path="/" 
          element={
            <Dashboard 
              currentRole={currentRole} 
              requests={globalRequests} 
              setShowReviewFor={setShowReviewFor} 
              setActiveChat={setActiveChat}
              setActiveCheckout={setActiveCheckout}
            />
          } 
        />
        <Route 
          path="/book" 
          element={
            <BookingWizard 
              currentRole={currentRole} 
              onClose={() => navigate('/')}
              onSuccess={handleBookingSuccess}
            />
          } 
        />
        <Route path="/tickets" element={<MemberTickets currentRole={currentRole} requests={globalRequests} />} />
        <Route path="/chairman" element={<ChairmanPortal />} />
        <Route path="/billing" element={<BillingPortal />} />
        <Route path="/auditor" element={<AuditorPortal />} />
        <Route path="/board" element={<CoverageFloorBoard />} />
        <Route path="/pos" element={<PosPortal currentSociety={currentSociety} initialTab="billing" />} />
        <Route path="/pos/kds" element={<PosPortal currentSociety={currentSociety} initialTab="kds" />} />
        <Route path="/worker" element={<WorkerPortal requests={globalRequests} onUpdate={updateRequestStatus} currentUser={currentUser} />} />
        <Route path="/supervisor" element={<SupervisorConsole requests={globalRequests} onUpdate={updateRequestStatus} />} />
        <Route path="/director" element={
          <div style={{ padding: 48, textAlign: 'center' }}>
            <h2>Internal Portal Moved</h2>
            <p style={{ color: 'var(--text-muted)' }}>
              Internal staff and Directors now sign in at{' '}
              <a href="https://console.altsan.com" style={{ color: 'var(--text-link)' }}>https://console.altsan.com</a>.
            </p>
          </div>
        } />
        <Route path="/admin/verification" element={<WorkerVerification />} />
        <Route path="/admin/analytics" element={<AdminAnalytics />} />
        <Route path="/tracking" element={<TrackingMap />} />
      </Routes>
      </Suspense>

      {/* Cross-Platform Review Trigger */}
      <AnimatePresence>
        {showReviewFor && (
          <ReviewModal 
            request={showReviewFor} 
            onClose={() => setShowReviewFor(null)} 
            onSubmit={handleReviewSubmit}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeChat && (
          <ChatWindow 
            request={activeChat}
            currentUser={currentUser}
            messages={activeChat.messages || []}
            onSendMessage={handleSendMessage}
            onClose={() => setActiveChat(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeCheckout && (
          <PaymentCheckout 
            request={activeCheckout}
            onPaymentSuccess={handlePaymentSuccess}
            onClose={() => setActiveCheckout(null)}
          />
        )}
      </AnimatePresence>

      <NotificationCenter 
        isOpen={showNotifications} 
        onClose={() => setShowNotifications(false)} 
      />

      <JoinSocietyModal
        isOpen={showJoinModal}
        onClose={() => setShowJoinModal(false)}
      />

      {/* Global Product Tour */}
      <ProductTour />

    </AppShell>
  );
};

const App = () => {
  return (
    <ThemeProvider>
      <Router>
        <MainLayout />
      </Router>
    </ThemeProvider>
  );
};

export default App;

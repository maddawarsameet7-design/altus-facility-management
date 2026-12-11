import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { requestApi, reviewApi, resolveApiBaseUrl, authApi } from './utils/api';
import { fetchAndApplyConfigBundle } from './utils/configBundle';
import { isRouteAllowed, resolvePostLoginRoute } from './utils/loginRouting';
import { ChooseWorkspacePage, NoAccessPage, NotAvailablePage } from './components/RoutingPages';
import useStore from './store/useStore';
import {
  Briefcase,
  ChartBar,
  Drop,
  FileText,
  House,
  Lightning,
  PlusCircle,
  ShieldCheck,
  SignOut,
  Sparkle,
  Trash,
  UserCircle,
} from '@phosphor-icons/react';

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
const OrgPortal = lazy(() => import('./components/OrgPortal'));
const DesignPreview = import.meta.env.DEV ? lazy(() => import('./components/DesignPreview')) : null;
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
import { Bell, Sun, Moon, Buildings } from '@phosphor-icons/react';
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
    'Housekeeping': { icon: Sparkle, color: 'var(--accent)' },
    'Security Guard': { icon: ShieldCheck, color: 'var(--secondary)' },
    'Electrician': { icon: Lightning, color: 'var(--status-warning)' },
    'Plumber': { icon: Drop, color: 'var(--secondary)' },
    'Gardening': { icon: Sparkle, color: 'var(--accent)' }
  };
  return map[name] || { icon: FileText, color: 'var(--text-muted)' };
};

const MainLayout = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('altsan_token'));
  const [authContext, setAuthContext] = useState(null);
  const [portalBlocked, setPortalBlocked] = useState(null);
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

  const activeMembership = React.useMemo(() => {
    const list = authContext?.memberships || [];
    if (!list.length) return null;
    const targetId = currentSociety?.id || authContext?.default_client_id;
    return list.find((m) => String(m.client_id) === String(targetId)) || list[0];
  }, [authContext, currentSociety?.id]);

  const currentRole = String(activeMembership?.roles?.[0] || 'MEMBER').toLowerCase();

  const refreshAuthContext = useCallback(async ({ navigateOnLoad = false } = {}) => {
    if (!localStorage.getItem('altsan_token')) return;
    try {
      const { data } = await authApi.getContext();
      setPortalBlocked(null);
      setAuthContext(data);
      const list = data.memberships || [];
      const defaultSoc = list.find((m) => String(m.client_id) === String(data.default_client_id)) || list[0];
      if (defaultSoc) {
        setCurrentSociety({ id: defaultSoc.client_id, name: defaultSoc.name, client_type: defaultSoc.client_type });
      }
      if (navigateOnLoad) {
        const params = new URLSearchParams(window.location.search);
        const dest = resolvePostLoginRoute(data, params.get('next') || '');
        navigate(dest, { replace: true });
      }
    } catch (err) {
      if (err.response?.status === 401) {
        setIsAuthenticated(false);
        setAuthContext(null);
        navigate('/login');
      } else if (err.response?.status === 403 && err.response?.data?.portal) {
        setPortalBlocked(err.response.data);
        setAuthContext({ memberships: [] });
        navigate('/no-access', { replace: true });
      } else {
        setAuthContext({ memberships: [], _error: true });
      }
    }
  }, [navigate, setCurrentSociety]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshAuthContext({ navigateOnLoad: false });
    }
    const onRefresh = (ev) => {
      if (ev?.detail?.status === 401) {
        setIsAuthenticated(false);
        setAuthContext(null);
        navigate('/login');
      } else {
        refreshAuthContext({ navigateOnLoad: false });
      }
    };
    window.addEventListener('altsan-auth-context-refresh', onRefresh);
    return () => window.removeEventListener('altsan-auth-context-refresh', onRefresh);
  }, [isAuthenticated, refreshAuthContext, navigate]);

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

  const handleLoginSuccess = async (payload) => {
    setIsAuthenticated(true);
    setCurrentUser(payload.username);
    localStorage.setItem('altsan_user', payload.username);
    localStorage.removeItem('altsan_role');
    await refreshAuthContext({ navigateOnLoad: true });
  };

  const handleSelectClient = async (clientId) => {
    try {
      const { data } = await authApi.selectClient(clientId);
      setAuthContext(data);
      const chosen = (data.memberships || []).find((m) => String(m.client_id) === String(clientId));
      if (chosen) {
        setCurrentSociety({ id: chosen.client_id, name: chosen.name, client_type: chosen.client_type });
        navigate(chosen.home_route || '/');
      }
    } catch {
      await refreshAuthContext({ navigateOnLoad: false });
    }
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
    setAuthContext(null);
    setPortalBlocked(null);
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

  const location = useLocation();

  if (import.meta.env.DEV && location.pathname === '/design-preview' && DesignPreview) {
    return (
      <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading design preview...</div>}>
        <DesignPreview />
      </Suspense>
    );
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="*" element={<LoginRegistration onLoginSuccess={handleLoginSuccess} />} />
      </Routes>
    );
  }

  const terms = getTerms(currentSociety?.client_type || 'SOCIETY', 'en');

  const getNavItemsForRole = (role) => {
    const ct = String(currentSociety?.client_type || 'SOCIETY').toUpperCase();
    if (ct === 'RESTAURANT' || ct === 'HOTEL') {
      if (role === 'kitchen') {
        return [{ path: '/pos/kds', label: 'Kitchen Display (KDS)', icon: ChartBar }];
      }
      return [
        { path: '/pos', label: 'POS Billing & Tables', icon: House },
        { path: '/pos/kds', label: 'Kitchen Display (KDS)', icon: ChartBar },
      ];
    }
    if (ct === 'HOSPITAL' || ct === 'OFFICE') {
      const orgItems = [
        { path: '/org', label: `${terms.client} Overview`, icon: ShieldCheck },
        { path: '/board', label: terms.coverage_board, icon: ChartBar },
        { path: '/tickets', label: terms.complaint, icon: FileText },
        { path: '/book', label: 'Request Service', icon: PlusCircle },
      ];
      if (['chairman', 'client_admin', 'billing_contact', 'site_manager'].includes(role)) {
        orgItems.splice(2, 0, { path: '/billing', label: 'Billing & Cost Centres', icon: FileText });
      }
      return orgItems;
    }
    switch (role) {
      case 'supervisor':
        return [
          { path: '/supervisor', label: 'Today Board', icon: House },
          { path: '/board', label: terms.coverage_board, icon: ChartBar },
          { path: '/admin/verification', label: 'Staff Verification', icon: UserCircle },
          { path: '/admin/analytics', label: 'Analytics', icon: ChartBar },
          { path: '/tracking', label: 'Site Tracking', icon: Briefcase }
        ];
      case 'chairman':
      case 'client_admin':
        return [
          { path: '/chairman', label: `${terms.client} Overview`, icon: ShieldCheck },
          { path: '/board', label: terms.coverage_board, icon: ChartBar },
          { path: '/billing', label: 'Billing & Cost Centres', icon: FileText },
          { path: '/auditor', label: terms.report, icon: FileText },
          { path: '/', label: 'Operations Feed', icon: House },
          { path: '/tickets', label: terms.complaint, icon: FileText }
        ];
      case 'site_manager':
        return [
          { path: '/board', label: terms.coverage_board, icon: ChartBar },
          { path: '/', label: 'Operations Feed', icon: House },
          { path: '/tickets', label: terms.complaint, icon: FileText }
        ];
      case 'billing_contact':
        return [
          { path: '/billing', label: 'Invoices & Cost Centres', icon: FileText }
        ];
      case 'auditor':
        return [
          { path: '/auditor', label: terms.report, icon: FileText },
          { path: '/board', label: terms.coverage_board, icon: ChartBar }
        ];
      case 'worker':
        return [
          { path: '/worker', label: 'Active Tasks', icon: Briefcase },
          { path: '/tracking', label: 'Site Location', icon: House }
        ];
      case 'department_head':
      case 'member':
      default:
        return [
          { path: '/', label: `${terms.requester} Home`, icon: House },
          { path: '/book', label: 'Book Service', icon: PlusCircle },
          { path: '/tickets', label: terms.complaint, icon: FileText }
        ];
    }
  };

  const navItems = getNavItemsForRole(currentRole);

  useEffect(() => {
    if (!isAuthenticated || !authContext) return;
    if ((authContext.memberships || []).length === 0 && location.pathname !== '/no-access') {
      navigate('/no-access', { replace: true });
      return;
    }
    if (activeMembership && !isRouteAllowed(location.pathname, activeMembership)) {
      navigate(activeMembership.home_route || '/', { replace: true });
    }
  }, [isAuthenticated, authContext, activeMembership, location.pathname, navigate]);

  if (isAuthenticated && !authContext && !portalBlocked) {
    return (
      <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading workspace...
      </div>
    );
  }

  return (
    <AppShell
      currentRole={currentRole}
      currentUser={currentUser || 'User'}
      currentSociety={currentSociety}
      societies={(authContext?.memberships || []).map((m) => ({ id: m.client_id, name: m.name, client_type: m.client_type }))}
      onSelectSociety={(soc) => handleSelectClient(soc.id)}
      onOpenJoinModal={activeMembership?.client_type === 'SOCIETY' ? () => setShowJoinModal(true) : undefined}
      navItems={navItems}
      activePath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onSignOut={handleSignOut}
      onToggleTheme={toggleTheme}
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
        <Route path="/org" element={<OrgPortal currentSociety={currentSociety} currentRole={currentRole} />} />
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
        <Route path="/no-access" element={<NoAccessPage portalBlocked={portalBlocked} onSignOut={handleSignOut} />} />
        <Route path="/choose-workspace" element={<ChooseWorkspacePage memberships={authContext?.memberships || []} onSelectClient={handleSelectClient} />} />
        <Route path="/not-available" element={<NotAvailablePage reason={new URLSearchParams(location.search).get('reason') || 'portal_unbuilt'} clientType={activeMembership?.client_type || 'SOCIETY'} onGoHome={() => navigate('/choose-workspace')} />} />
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

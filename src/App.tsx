import { useEffect, useState } from 'react';
import type { UserProfile, Game } from './types';
import Header from './components/Header';
import Footer from './components/Footer';
import Toast from './components/Toast';
import Storefront from './components/Storefront';
import Library from './components/Library';
import ProfileDashboard from './components/ProfileDashboard';
import DevPortal from './components/DevPortal';
import GameDetailModal from './components/GameDetailModal';
import TermsOfService from './components/TermsOfService';
import PrivacyPolicy from './components/PrivacyPolicy';
import Downloads from './components/Downloads';
import TestCatalog from './components/TestCatalog';
import { Gamepad2, Layers, Settings, User as UserIcon, Download, FlaskConical } from 'lucide-react';
import { startSSOBackgroundCheck } from './shared/auth/sso-helper';
import { OfflineManager } from './shared/offlineDb';

// Helper to parse current URL hash and query string params
const parseHash = () => {
  const hash = window.location.hash.replace('#', '');
  const [path, queryString] = hash.split('?');
  const pathParts = path.split('/');
  const tab = pathParts[0];
  const routeId = pathParts[1] || null;

  const params: Record<string, string> = {};
  if (queryString) {
    queryString.split('&').forEach(param => {
      const [key, value] = param.split('=');
      if (key) {
        params[key.toLowerCase()] = value !== undefined ? decodeURIComponent(value) : '';
      }
    });
  }
  return { tab, routeId, params };
};

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [activeTab, setActiveTab] = useState<'store' | 'library' | 'profile' | 'developer' | 'downloads' | 'testing'>(() => {
    const validTabs = ['store', 'library', 'profile', 'developer', 'downloads', 'testing'] as const;
    const { tab } = parseHash();
    if ((validTabs as readonly string[]).includes(tab)) {
      return tab as typeof validTabs[number];
    }
    return 'store';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  
  // Hub data states
  const [games, setGames] = useState<Game[]>([]);
  const [loadingGames, setLoadingGames] = useState(true);
  const [showDropdown, setShowDropdown] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [showLegal, setShowLegal] = useState<'terms' | 'privacy' | 'none'>('none');

  // Network offline/online & Sync Queue States
  const [isOffline, setIsOffline] = useState(OfflineManager.isOffline());
  const [pendingSyncCount, setPendingSyncCount] = useState(OfflineManager.getSyncQueue().length);
  const [isSyncing, setIsSyncing] = useState(false);
  const [installedApps, setInstalledApps] = useState<string[]>(OfflineManager.getInstallsCache());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (viewParam === 'privacy') {
      setShowLegal('privacy');
    } else if (viewParam === 'terms') {
      setShowLegal('terms');
    }

    const errParam = params.get('error');
    if (errParam) {
      showToastMsg('SSO Authentication failed. Please try again.', 'error');
      window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
    }
  }, []);

  // Sync activeTab and selectedGame changes to the URL hash
  useEffect(() => {
    // If games are still loading and there's a routeId in the current hash,
    // avoid clearing the routeId before games finish fetching.
    if (loadingGames) {
      const { routeId } = parseHash();
      if (routeId) {
        return;
      }
    }

    const currentHash = window.location.hash;
    let newHash = `#${activeTab}`;
    if (selectedGame) {
      newHash += `/${selectedGame.id}`;
    } else {
      if (activeTab === 'developer') {
        if (currentHash.startsWith('#developer?') || currentHash === '#developer') {
          newHash = currentHash;
        }
      }
    }
    if (window.location.hash !== newHash) {
      window.location.hash = newHash;
    }
  }, [activeTab, selectedGame, loadingGames]);

  // Dynamic SEO Head Updates
  useEffect(() => {
    let title = 'KBS Cloud Game Hub - Discover and Play Sci-Fi & Strategy Games';
    let description = 'Discover and play premium sci-fi, simulation, and multiplayer strategy games on KBS Cloud. Integrated with KBS SSO for instant secure login and telemetry tracking.';

    if (showLegal === 'privacy') {
      title = 'Privacy Policy | KBS Cloud';
      description = 'KBS Cloud Privacy Policy - Learn how we process user profiles, telemetry, and SSO authentication credentials securely.';
    } else if (showLegal === 'terms') {
      title = 'Terms of Service | KBS Cloud';
      description = 'KBS Cloud Terms of Service - Usage rules, service level agreements, and account terms for the KBS Cloud Game Hub.';
    } else if (selectedGame) {
      const genreTag = selectedGame.tags && selectedGame.tags.length > 0 ? selectedGame.tags[0] : 'Game';
      title = `${selectedGame.title} - ${genreTag} | KBS Cloud`;
      description = selectedGame.description || `Play ${selectedGame.title} on KBS Cloud. Launch instantly with your KBS SSO account.`;
    } else {
      switch (activeTab) {
        case 'library':
          title = 'My Game Library | KBS Cloud Hub';
          description = 'Access your personal KBS Cloud game collection, play installed titles, and launch Web & Native clients.';
          break;
        case 'profile':
          title = 'User Profile & Settings | KBS Cloud Hub';
          description = 'Manage your KBS Cloud profile, achievements, cloud saves, and linked SSO accounts.';
          break;
        case 'developer':
          title = 'Developer Portal & Game SDK | KBS Cloud';
          description = 'Publish indie games, manage telemetry webhooks, register OAuth clients, and integrate with the KBS SDK.';
          break;
        case 'downloads':
          title = 'Downloads - Desktop & Mobile Clients | KBS Cloud';
          description = 'Download official KBS Cloud launcher apps for Windows (Setup/Zip), Linux (AppImage), Android (APK), and macOS.';
          break;
        case 'testing':
          title = 'Test Catalog & Staging Games | KBS Cloud';
          description = 'Preview upcoming game prototypes, test builds, and experimental indie releases on KBS Cloud.';
          break;
        case 'store':
        default:
          title = 'KBS Cloud Game Hub - Discover and Play Sci-Fi & Strategy Games';
          description = 'Discover and play premium sci-fi, simulation, and multiplayer strategy games on KBS Cloud.';
          break;
      }
    }

    document.title = title;
    
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute('content', description);
    }

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);

    const twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) twTitle.setAttribute('content', title);

    const twDesc = document.querySelector('meta[name="twitter:description"]');
    if (twDesc) twDesc.setAttribute('content', description);
  }, [activeTab, selectedGame, showLegal]);

  // Sync URL hash changes to activeTab and selectedGame (handles back/forward navigation, initial load, and games load)
  useEffect(() => {
    const validTabs = ['store', 'library', 'profile', 'developer', 'downloads', 'testing'] as const;
    
    const syncFromHash = () => {
      const { tab, routeId } = parseHash();

      if ((validTabs as readonly string[]).includes(tab)) {
        setActiveTab(tab as typeof validTabs[number]);
        
        if (routeId) {
          if (games.length > 0) {
            const effectiveRouteId = routeId === 'craft-realm' ? 'thera' : routeId;
            const foundGame = games.find(g => g.id === effectiveRouteId);
            if (foundGame) {
              setSelectedGame(foundGame);
              if (routeId === 'craft-realm') {
                window.location.hash = `#${tab}/thera`;
              }
            } else if (!loadingGames) {
              setSelectedGame(null);
            }
          } else if (!loadingGames) {
            setSelectedGame(null);
          }
        } else {
          setSelectedGame(null);
        }
      }
    };

    // Run sync on mount and whenever games list updates
    syncFromHash();

    window.addEventListener('hashchange', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
    };
  }, [games, loadingGames]);

  // Auth protection redirect: if active tab requires user but loadingSession completes and user is null, fallback to 'store'
  useEffect(() => {
    if (!loadingSession && !user) {
      if (activeTab === 'profile' || activeTab === 'developer') {
        Promise.resolve().then(() => {
          setActiveTab('store');
        });
      }
    }
  }, [loadingSession, user, activeTab]);
  
  // Performance mode state & effect
  const [performanceMode, setPerformanceMode] = useState<boolean>(() => {
    return localStorage.getItem('perf-mode') === 'true';
  });

  useEffect(() => {
    if (performanceMode) {
      document.body.classList.add('perf-mode');
    } else {
      document.body.classList.remove('perf-mode');
    }
    localStorage.setItem('perf-mode', String(performanceMode));
  }, [performanceMode]);



  const showToastMsg = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchSession = () => {
    if (OfflineManager.isOffline()) {
      const cached = OfflineManager.getProfileCache();
      setUser(cached);
      setLoadingSession(false);
      return;
    }

    fetch('/api/auth/me')
      .then(res => {
        if (res.ok) return res.json();
        throw new Error('Unauthorized');
      })
      .then(data => {
        if (data.success && data.user) {
          setUser(data.user);
          OfflineManager.saveProfileCache(data.user);
        } else {
          setUser(null);
          OfflineManager.saveProfileCache(null);
        }
      })
      .catch(() => {
        setUser(null);
        OfflineManager.saveProfileCache(null);
      })
      .finally(() => {
        setLoadingSession(false);
      });
  };

  const fetchAppsList = () => {
    setLoadingGames(true);
    if (OfflineManager.isOffline()) {
      const cached = OfflineManager.getGamesCache();
      setGames(cached);
      setLoadingGames(false);
      return;
    }

    fetch('/api/apps')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setGames(data.apps);
          OfflineManager.saveGamesCache(data.apps);
        }
      })
      .catch(err => {
        console.error('Failed to fetch storefront applications:', err);
        const cached = OfflineManager.getGamesCache();
        setGames(cached);
      })
      .finally(() => {
        setLoadingGames(false);
      });
  };

  const fetchInstallsList = () => {
    if (OfflineManager.isOffline()) {
      setInstalledApps(OfflineManager.getInstallsCache());
      return;
    }

    fetch('/api/profile/installs')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.installs) {
          setInstalledApps(data.installs);
          OfflineManager.saveInstallsCache(data.installs);
        }
      })
      .catch(() => {
        setInstalledApps(OfflineManager.getInstallsCache());
      });
  };

  // Sync handler triggered manually or automatically
  const handleSync = async () => {
    if (OfflineManager.isOffline()) {
      showToastMsg('Cannot sync while offline.', 'error');
      return;
    }
    setIsSyncing(true);
    showToastMsg('Synchronizing offline updates with cloud server...', 'info');

    // Cool visual delay for premium sync spinner look
    await new Promise(r => setTimeout(r, 800));

    const result = await OfflineManager.syncDatabase();
    setIsSyncing(false);
    if (result.success) {
      showToastMsg(`Database synced successfully! ${result.syncedCount} changes pushed.`, 'success');
      fetchSession();
      fetchAppsList();
      fetchInstallsList();
    } else {
      showToastMsg(`Sync issues: ${result.errors.join(', ')}`, 'error');
    }
  };

  const toggleOfflineMode = () => {
    const nextForceOffline = !OfflineManager.isForceOffline();
    OfflineManager.setForceOffline(nextForceOffline);
    setIsOffline(nextForceOffline || !navigator.onLine);
    showToastMsg(
      nextForceOffline ? 'Offline mode forced active. Offline database loaded.' : 'Network mode restored. Reconnecting...',
      nextForceOffline ? 'info' : 'success'
    );
  };

  // Check login session & fetch games list & listen for sync events
  useEffect(() => {
    let active = true;
    let cleanupBackgroundCheck: (() => void) | null = null;

    const handleNetworkChange = () => {
      const offline = OfflineManager.isOffline();
      setIsOffline(offline);
      
      if (!offline) {
        OfflineManager.syncDatabase().then(result => {
          if (result.success && result.syncedCount > 0) {
            showToastMsg(`Reconnected! ${result.syncedCount} offline updates synced.`, 'success');
          }
          fetchSession();
          fetchAppsList();
          fetchInstallsList();
        });
      } else {
        fetchSession();
        fetchAppsList();
        fetchInstallsList();
      }
    };

    window.addEventListener('kbs_network_state_change', handleNetworkChange);
    window.addEventListener('online', handleNetworkChange);
    window.addEventListener('offline', handleNetworkChange);

    const handleSyncQueueChange = () => {
      setPendingSyncCount(OfflineManager.getSyncQueue().length);
    };
    window.addEventListener('kbs_sync_queue_change', handleSyncQueueChange);

    const handleInstallsChange = () => {
      setInstalledApps(OfflineManager.getInstallsCache());
    };
    window.addEventListener('kbs_installs_change', handleInstallsChange);

    const checkSessionAndAuth = () => {
      if (OfflineManager.isOffline()) {
        const cached = OfflineManager.getProfileCache();
        setUser(cached);
        setLoadingSession(false);
        return;
      }

      fetch('/api/auth/me')
        .then(res => {
          if (res.ok) return res.json();
          throw new Error('Unauthorized');
        })
        .then(data => {
          if (!active) return;
          if (data.success && data.user) {
            setUser(data.user);
            OfflineManager.saveProfileCache(data.user);
          } else {
            setUser(null);
            OfflineManager.saveProfileCache(null);
            cleanupBackgroundCheck = startSSOBackgroundCheck({
              clientId: 'kbs-cloud',
              onSuccess: () => {
                fetch('/api/auth/me')
                  .then(res => res.json())
                  .then(data => {
                    if (data.success && data.user && active) {
                      setUser(data.user);
                      OfflineManager.saveProfileCache(data.user);
                    }
                  })
                  .catch(() => {});
              }
            });
          }
        })
        .catch(() => {
          if (!active) return;
          setUser(null);
          OfflineManager.saveProfileCache(null);
          cleanupBackgroundCheck = startSSOBackgroundCheck({
            clientId: 'kbs-cloud',
            onSuccess: () => {
              fetch('/api/auth/me')
                .then(res => res.json())
                .then(data => {
                  if (data.success && data.user && active) {
                    setUser(data.user);
                    OfflineManager.saveProfileCache(data.user);
                  }
                })
                .catch(() => {});
            }
          });
        })
        .finally(() => {
          if (active) {
            setLoadingSession(false);
          }
        });
    };

    checkSessionAndAuth();
    fetchAppsList();
    fetchInstallsList();

    const syncInterval = setInterval(() => {
      if (!OfflineManager.isOffline()) {
        fetchAppsList();
        fetchInstallsList();
      }
    }, 60000);

    return () => {
      active = false;
      if (cleanupBackgroundCheck) {
        cleanupBackgroundCheck();
      }
      clearInterval(syncInterval);
      window.removeEventListener('kbs_network_state_change', handleNetworkChange);
      window.removeEventListener('online', handleNetworkChange);
      window.removeEventListener('offline', handleNetworkChange);
      window.removeEventListener('kbs_sync_queue_change', handleSyncQueueChange);
      window.removeEventListener('kbs_installs_change', handleInstallsChange);
    };
  }, []);

  const getAuthServerUrl = () => {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      const port = window.location.port;
      if (port === '28000' || port === '29000') {
        return 'http://localhost:28001';
      }
      return 'http://localhost:19001';
    }
    return 'https://auth.kbs-cloud.com';
  };

  const handleSignIn = () => {
    const isPackaged = window.location.protocol === 'file:' || 
                       window.location.hostname === '' ||
                       navigator.userAgent.toLowerCase().includes('electron');
                       
    const authUrl = getAuthServerUrl();
    
    if (isPackaged) {
      // In packaged Electron mode, open a popup window to prevent navigating the main app frame.
      // Redirect back to the production backend callback, passing source=iframe to get postMessage callback.
      const isLocalFile = window.location.protocol === 'file:' || window.location.hostname === '';
      const backendOrigin = isLocalFile ? 'https://kbs-cloud.com' : 'http://localhost:29000';
      
      const redirectUri = encodeURIComponent(`${backendOrigin}/api/auth/callback?source=iframe`);
      const targetUrl = `${authUrl}/api/auth/authorize?client_id=kbs-cloud&redirect_uri=${redirectUri}`;
      
      const loginWindow = window.open(targetUrl, '_blank', 'width=600,height=700');
      
      const handleMessage = (event: MessageEvent) => {
        if (event.data && event.data.type === 'SSO_LOGIN_SUCCESS') {
          if (loginWindow && !loginWindow.closed) {
            loginWindow.close();
          }
          window.removeEventListener('message', handleMessage);
          fetchSession();
          fetchAppsList();
          fetchInstallsList();
        }
      };
      
      window.addEventListener('message', handleMessage);
      
      const checkClosed = setInterval(() => {
        if (!loginWindow || loginWindow.closed) {
          clearInterval(checkClosed);
          window.removeEventListener('message', handleMessage);
          fetchSession();
          fetchAppsList();
          fetchInstallsList();
        }
      }, 1000);
    } else {
      const redirectUri = encodeURIComponent(`${window.location.origin}/api/auth/callback`);
      window.location.href = `${authUrl}/api/auth/authorize?client_id=kbs-cloud&redirect_uri=${redirectUri}`;
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setUser(null);
      OfflineManager.saveProfileCache(null);
      setShowDropdown(false);
      setActiveTab('store');
      showToastMsg('Logged out from hub successfully.', 'success');
      
      const authUrl = getAuthServerUrl();
      window.location.href = `${authUrl}/api/auth/logout?redirect_uri=${encodeURIComponent(window.location.origin)}`;
    } catch {
      showToastMsg('Failed to log out cleanly.', 'error');
    }
  };

  const getLaunchUrl = (game: Game) => {
    const isLocalFileMode = window.location.protocol === 'file:';
    
    const getGameFolder = (gameId: string) => {
      switch (gameId) {
        case 'tickerclash': return 'ticker-clash';
        case 'sudoku': return 'sudoku-neon';
        case 'alchemist': return 'alchemists-crucible';
        default: return gameId; // 'starswarm', 'retrosweeper', 'gridlock-neon', 'sudoku-neon'
      }
    };

    const checkFileExists = (url: string): boolean => {
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('HEAD', url, false);
        xhr.send();
        return xhr.status === 200 || xhr.status === 0;
      } catch {
        return false;
      }
    };

    if (isLocalFileMode && installedApps.includes(game.id)) {
      const folderName = getGameFolder(game.id);
      const pathname = window.location.pathname;
      const wsMarker = '/kbs-cloud/kbs-cloud/';
      const wsIndex = pathname.indexOf(wsMarker);
      
      if (wsIndex !== -1) {
        const workspaceRoot = pathname.substring(0, wsIndex);
        return `file://${workspaceRoot}/kbs-cloud/${folderName}/dist/index.html`;
      }
      
      const candidates = [
        `../../../games/${folderName}/dist/index.html`,
        `../../../games/${folderName}/resources/app/dist/index.html`,
        `../../../games/${folderName}-win32-x64/resources/app/dist/index.html`,
        `../../../games/${folderName}-linux-x64/resources/app/dist/index.html`,
        `../../../games/${folderName}-darwin-x64/${folderName}.app/Contents/Resources/app/dist/index.html`,
        `../../../games/${folderName}/${folderName}.app/Contents/Resources/app/dist/index.html`
      ];

      for (const candidate of candidates) {
        if (checkFileExists(candidate)) {
          return candidate;
        }
      }
      
      console.warn(`Local assets for ${game.title} not found at any candidate path. Falling back to production URL.`);
    }

    if (activeTab === 'testing') {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return game.dev_url;
      }
      return `${window.location.origin}/test/${game.id}/`;
    }
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return game.dev_url;
    }
    return game.prod_url;
  };

  const handleInstallToggle = (gameId: string, installed: boolean) => {
    OfflineManager.setLocalInstallStatus(gameId, installed);
    
    if (!isOffline) {
      // If online, also fire API call immediately to SQLite server
      const method = installed ? 'POST' : 'DELETE';
      const endpoint = installed ? '/api/profile/installs' : `/api/profile/installs/${gameId}`;
      const body = installed ? JSON.stringify({ appId: gameId }) : undefined;
      
      fetch(endpoint, {
        method,
        headers: installed ? { 'Content-Type': 'application/json' } : undefined,
        body
      })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          fetchInstallsList();
        }
      })
      .catch(err => {
        console.error('Failed to sync install toggle with backend:', err);
      });
    } else {
      // Just update local state since hook is listening
      setInstalledApps(OfflineManager.getInstallsCache());
    }
  };

  return (
    <div className="app-container">
      <div className="space-background" />

      {/* TOAST SYSTEM */}
      <Toast toast={toast} />

      {/* HEADER NAVBAR */}
      <Header
        user={user}
        loadingSession={loadingSession}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        showDropdown={showDropdown}
        setShowDropdown={setShowDropdown}
        handleSignIn={handleSignIn}
        handleSignOut={handleSignOut}
        performanceMode={performanceMode}
        setPerformanceMode={setPerformanceMode}
        isOffline={isOffline}
        toggleOfflineMode={toggleOfflineMode}
        pendingSyncCount={pendingSyncCount}
        isSyncing={isSyncing}
        onSync={handleSync}
      />

      {/* MAIN CONTAINER */}
      <main className="content-container">
        {activeTab === 'store' && (
          <Storefront
            games={games}
            loadingGames={loadingGames}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            setSelectedGame={setSelectedGame}
            getLaunchUrl={getLaunchUrl}
            isOffline={isOffline}
            installedApps={installedApps}
            onInstallToggle={handleInstallToggle}
            showToastMsg={showToastMsg}
          />
        )}

        {activeTab === 'library' && (
          <Library
            user={user}
            games={games}
            loadingGames={loadingGames}
            setSelectedGame={setSelectedGame}
            getLaunchUrl={getLaunchUrl}
            handleSignIn={handleSignIn}
            isOffline={isOffline}
            installedApps={installedApps}
            onInstallToggle={handleInstallToggle}
            showToastMsg={showToastMsg}
          />
        )}

        {activeTab === 'testing' && (
          <TestCatalog
            games={games}
            loadingGames={loadingGames}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            setSelectedGame={setSelectedGame}
            isOffline={isOffline}
            installedApps={installedApps}
            onInstallToggle={handleInstallToggle}
            showToastMsg={showToastMsg}
          />
        )}

        {activeTab === 'downloads' && (
          <Downloads />
        )}

        {activeTab === 'profile' && user && (
          <ProfileDashboard
            key={user.email}
            user={user}
            onProfileUpdated={fetchSession}
            showToastMsg={showToastMsg}
          />
        )}

        {activeTab === 'developer' && user && (
          <DevPortal
            key={user.email}
            user={user}
            onRefreshStorefront={fetchAppsList}
            showToastMsg={showToastMsg}
            onProfileUpdated={fetchSession}
          />
        )}
      </main>

      {/* GAME DETAIL MODAL */}
      {selectedGame && (
        <GameDetailModal
          game={selectedGame}
          onClose={() => setSelectedGame(null)}
          user={user}
          getLaunchUrl={getLaunchUrl}
          isOffline={isOffline}
          installed={installedApps.includes(selectedGame.id)}
          onInstallToggle={(installed) => handleInstallToggle(selectedGame.id, installed)}
        />
      )}

      {/* FOOTER */}
      <Footer onNavigate={(page) => setShowLegal(page)} onNavigateTab={setActiveTab} />

      {/* LEGAL OVERLAYS */}
      {showLegal === 'terms' && (
        <TermsOfService onBack={() => setShowLegal('none')} />
      )}
      {showLegal === 'privacy' && (
        <PrivacyPolicy onBack={() => setShowLegal('none')} />
      )}

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="mobile-nav">
        <button 
          className={`mobile-nav-item ${activeTab === 'store' ? 'active' : ''}`}
          onClick={() => setActiveTab('store')}
        >
          <Gamepad2 size={20} />
          <span>Store</span>
        </button>
        <button 
          className={`mobile-nav-item ${activeTab === 'library' ? 'active' : ''}`}
          onClick={() => setActiveTab('library')}
        >
          <Layers size={20} />
          <span>Library</span>
        </button>
        <button 
          className={`mobile-nav-item ${activeTab === 'downloads' ? 'active' : ''}`}
          onClick={() => setActiveTab('downloads')}
        >
          <Download size={20} />
          <span>Client</span>
        </button>
        <button 
          className={`mobile-nav-item ${activeTab === 'testing' ? 'active' : ''}`}
          onClick={() => setActiveTab('testing')}
        >
          <FlaskConical size={20} />
          <span>Testing</span>
        </button>
        {user && (
          <button 
            className={`mobile-nav-item ${activeTab === 'developer' ? 'active' : ''}`}
            onClick={() => setActiveTab('developer')}
          >
            <Settings size={20} />
            <span>Dev Portal</span>
          </button>
        )}
        {user && (
          <button 
            className={`mobile-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            <UserIcon size={20} />
            <span>Profile</span>
          </button>
        )}
      </nav>
    </div>
  );
}

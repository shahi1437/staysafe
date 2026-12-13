import { BrowserRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { ClientRoutes } from './routes/ClientRoutes';
import { StaySpaceAIBot } from './components/ai/StaySpaceAIBot';
import { InstallAppBanner } from './components/pwa/InstallAppBanner';
import { useLiveConnection } from './lib/liveUpdates';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function Extras() {
  useLiveConnection();
  // The embedded listing page sits inside other websites, where these would be in the way.
  if (useLocation().pathname.startsWith('/embed/')) return null;
  return (
    <>
      <InstallAppBanner />
      <StaySpaceAIBot />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ClientRoutes />
        <Extras />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              fontSize: '14px',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '12px 16px',
            },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

import { lazy, Suspense, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { getSiteRoute } from './routes';
import { GroupChatLauncher } from './GroupChatLauncher.jsx';

const GroupChat = lazy(() => import('./GroupChat.jsx'));

export default function FeatureUnlocks() {
  const [user, setUser] = useState(null);
  const [route, setRoute] = useState(getSiteRoute);

  useEffect(() => {
    const updateRoute = () => setRoute(getSiteRoute());
    window.addEventListener('popstate', updateRoute);
    window.addEventListener('hashchange', updateRoute);
    return () => {
      window.removeEventListener('popstate', updateRoute);
      window.removeEventListener('hashchange', updateRoute);
    };
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(data?.session?.user || null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user || null);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return <>
    <Suspense fallback={null}>
      {route === 'group-chat' && <GroupChat />}
    </Suspense>
    <GroupChatLauncher user={user} />
  </>;
}

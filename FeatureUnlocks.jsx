import { useEffect, useState } from 'react';
import GroupChat, { GroupChatLauncher } from './GroupChat.jsx';
import { supabase } from './supabase';

export default function FeatureUnlocks() {
  const [user, setUser] = useState(null);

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
    <GroupChat />
    <GroupChatLauncher user={user} />
  </>;
}

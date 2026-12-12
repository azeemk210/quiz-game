'use client';

import dynamic from 'next/dynamic';

// The form restores the host's last paste from localStorage as it first renders,
// so it is loaded in the browser only.
const CreateQuizForm = dynamic(() => import('@/components/Host/CreateQuizForm'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-kahoot-purple text-white flex items-center justify-center">
      <p className="text-2xl font-black animate-pulse">Loading…</p>
    </div>
  ),
});

export default function CreateHostPage() {
  return <CreateQuizForm />;
}

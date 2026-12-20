'use client';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const FloatingAIAssistant = dynamic(
  () => import('@/components/FloatingAIAssistant').then((mod) => mod.default),
  {
    ssr: false,
    loading: () => (
      <div
        className='fixed bottom-6 right-6 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg'
        aria-label='Loading AI Assistant'
      >
        🤖
      </div>
    ),
  }
);

export default function FloatingAIAssistantWrapper() {
  const pathname = usePathname();

  // Strictly restrict internal DB-connected AI assistant to authenticated dashboard routes
  if (!pathname?.startsWith('/dashboard')) {
    return null;
  }

  return <FloatingAIAssistant />;
}

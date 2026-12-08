import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { router } from '@/routes/router'
import { queryClient } from '@/services/queryClient'

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      {/* Neutral toasts to match the black/grey theme; errors keep a deep-red title and icon. */}
      <Toaster
        // Bottom-right so toasts never cover the sticky header's navigation.
        position="bottom-right"
        closeButton
        toastOptions={{
          classNames: {
            toast: 'font-sans border-neutral-200! shadow-lg!',
            title: 'text-neutral-900!',
            description: 'text-neutral-600!',
            actionButton: 'bg-neutral-900! text-white!',
            success: '[&_[data-icon]]:text-neutral-900!',
            error: '[&_[data-title]]:text-red-700! [&_[data-icon]]:text-red-700!',
          },
        }}
      />
    </QueryClientProvider>
  )
}

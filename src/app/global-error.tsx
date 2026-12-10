'use client'

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  return (
    <html lang="en">
      <body>
        <main
          style={{
            alignItems: 'center',
            background: '#101719',
            color: '#f4f7f6',
            display: 'flex',
            fontFamily: 'Inter, system-ui, sans-serif',
            justifyContent: 'center',
            minHeight: '100vh',
            padding: '24px',
          }}
        >
          <section style={{ maxWidth: '520px', textAlign: 'center' }}>
            <h1 style={{ fontSize: '24px', margin: '0 0 12px' }}>Something went wrong</h1>
            <p style={{ color: '#aebbb8', lineHeight: 1.6, margin: '0 0 24px' }}>
              nmellow could not open this page. Try again to reload it safely.
            </p>
            <button
              type="button"
              onClick={unstable_retry}
              style={{
                background: '#168c82',
                border: 0,
                borderRadius: '8px',
                color: '#ffffff',
                cursor: 'pointer',
                font: 'inherit',
                fontWeight: 700,
                padding: '10px 16px',
              }}
            >
              Try again
            </button>
            {error.digest && <p style={{ color: '#7f918d', fontSize: '12px', marginTop: '18px' }}>Reference: {error.digest}</p>}
          </section>
        </main>
      </body>
    </html>
  )
}

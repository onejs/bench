import './app.css'
import { Slot } from 'one'

export default function RootLayout() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>CardMarket - Trading Card Marketplace</title>
      </head>
      <body className="min-h-screen bg-gray-50 font-sans">
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <nav className="flex items-center justify-between">
              <a href="/" className="text-2xl font-bold text-blue-600">CardMarket</a>
              <div className="flex items-center gap-6">
                <a href="/games" className="text-gray-600 hover:text-gray-900">Games</a>
                <a href="/search" className="text-gray-600 hover:text-gray-900">Search</a>
                <a href="/sellers" className="text-gray-600 hover:text-gray-900">Sellers</a>
                <a href="/cart" className="text-gray-600 hover:text-gray-900">Cart</a>
              </div>
            </nav>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 py-8">
          <Slot />
        </main>
        <footer className="bg-white border-t mt-auto">
          <div className="max-w-7xl mx-auto px-4 py-6 text-center text-gray-500 text-sm">
            CardMarket - Trading Card Marketplace Benchmark
          </div>
        </footer>
      </body>
    </html>
  )
}

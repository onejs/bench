import { useLoader } from 'one'
import { db } from '~/lib/db'
export const loader = async ({ params }: { params: { slug: string } }) => {
  const seller = await db.getSellerWithListings(params.slug, 1, 20)
  if (!seller) return { seller: null, cards: [], page: 1 }
  const cards = await db.findMany('cards', seller.listings.map((l: any) => l.cardId))
  return { seller, cards, page: 1 }
}
export default function SellerDetailPage() {
  const { seller, cards, page } = useLoader(loader)
  if (!seller) return <div className="text-center py-12"><h1 className="text-2xl font-bold mb-4">Seller Not Found</h1><a href="/sellers" className="text-blue-600 hover:underline">Back to Sellers</a></div>
  const cardMap = new Map(cards.map((c: any) => [c.id, c]))
  return (
    <div>
      <div className="mb-8">
        <a href="/sellers" className="text-blue-600 hover:underline mb-4 inline-block">&larr; Back to Sellers</a>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-start justify-between">
            <div><h1 className="text-3xl font-bold">{seller.name}</h1><p className="text-gray-600 mt-1">{seller.location}</p></div>
            <div className="text-right"><div className="flex items-center gap-1 text-xl"><span className="text-yellow-500">&#9733;</span><span className="font-bold">{seller.rating.toFixed(1)}</span></div><p className="text-sm text-gray-500">{seller.salesCount.toLocaleString()} sales</p></div>
          </div>
        </div>
      </div>
      <h2 className="text-2xl font-bold mb-6">Current Listings</h2>
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr><th className="px-4 py-3 text-left text-sm font-semibold">Card</th><th className="px-4 py-3 text-left text-sm font-semibold">Condition</th><th className="px-4 py-3 text-left text-sm font-semibold">Language</th><th className="px-4 py-3 text-right text-sm font-semibold">Price</th><th className="px-4 py-3 text-right text-sm font-semibold">Stock</th></tr>
          </thead>
          <tbody className="divide-y">
            {seller.listings.map((listing: any) => {
              const card = cardMap.get(listing.cardId) as any
              return (
                <tr key={listing.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3"><a href={`/cards/${listing.cardId}`} className="text-blue-600 hover:underline">{card?.name || listing.cardId}</a><span className="text-xs text-gray-500 ml-2">{card?.number}</span></td>
                  <td className="px-4 py-3 text-sm">{listing.condition}</td>
                  <td className="px-4 py-3 text-sm">{listing.language}</td>
                  <td className="px-4 py-3 text-right font-semibold">${listing.price.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right text-sm">{listing.quantity}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {seller.totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          {page > 1 && <a href={`/sellers/${seller.slug}?page=${page - 1}`} className="px-4 py-2 bg-white border rounded hover:bg-gray-50">Previous</a>}
          <span className="px-4 py-2">Page {page} of {seller.totalPages}</span>
          {page < seller.totalPages && <a href={`/sellers/${seller.slug}?page=${page + 1}`} className="px-4 py-2 bg-white border rounded hover:bg-gray-50">Next</a>}
        </div>
      )}
    </div>
  )
}

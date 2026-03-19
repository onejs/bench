import { useLoader } from 'one'
import { db } from '~/lib/db'
export const loader = async ({ request }: { request?: Request }) => {
  const url = request ? new URL(request.url) : null
  const searchConfig = {
    q: url?.searchParams.get('q') || undefined,
    game: url?.searchParams.get('game') || undefined,
    page: Number(url?.searchParams.get('page')) || 1,
    limit: 24,
    sort: (url?.searchParams.get('sort') as any) || undefined,
    order: (url?.searchParams.get('order') as any) || 'asc',
  }
  const [results, games] = await Promise.all([db.searchCards(searchConfig), db.getGames()])
  return { results, games, searchConfig }
}
export default function SearchPage() {
  const { results, games, searchConfig } = useLoader(loader)
  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">Search Cards</h1>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-4 sticky top-4">
            <form>
              <div className="mb-4"><label className="block text-sm font-semibold mb-2">Search</label><input type="text" name="q" defaultValue={searchConfig.q} placeholder="Card name..." className="w-full border rounded px-3 py-2" /></div>
              <div className="mb-4"><label className="block text-sm font-semibold mb-2">Game</label>
                <select name="game" defaultValue={searchConfig.game} className="w-full border rounded px-3 py-2">
                  <option value="">All Games</option>
                  {games.map((g: any) => <option key={g.id} value={g.slug}>{g.name}</option>)}
                </select>
              </div>
              <div className="mb-4"><label className="block text-sm font-semibold mb-2">Sort By</label>
                <select name="sort" defaultValue={searchConfig.sort} className="w-full border rounded px-3 py-2"><option value="">Relevance</option><option value="name">Name</option><option value="price">Price</option></select>
              </div>
              <button type="submit" className="w-full bg-blue-600 text-white rounded py-2 hover:bg-blue-700">Apply Filters</button>
            </form>
          </div>
        </div>
        <div className="lg:col-span-3">
          <p className="text-gray-600 mb-4">{results.total.toLocaleString()} results{searchConfig.q ? ` for "${searchConfig.q}"` : ''}</p>
          {results.items.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-8 text-center"><p className="text-gray-500">No cards found. Try adjusting your filters.</p></div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {results.items.map((card: any) => (
                  <a key={card.id} href={`/cards/${card.id}`} className="bg-white rounded-lg shadow p-3 hover:shadow-md transition">
                    <div className="aspect-[3/4] bg-gray-100 rounded mb-2 flex items-center justify-center"><span className="text-gray-400 text-xs">{card.number}</span></div>
                    <h3 className="font-semibold text-sm truncate">{card.name}</h3>
                    <p className="text-xs text-gray-500">{card.rarity}</p>
                    <p className="text-xs text-gray-400">{card.type}</p>
                  </a>
                ))}
              </div>
              {results.totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-8">
                  {results.page > 1 && <a href={`/search?q=${searchConfig.q || ''}&page=${results.page - 1}`} className="px-4 py-2 bg-white border rounded hover:bg-gray-50">Previous</a>}
                  <span className="px-4 py-2">Page {results.page} of {results.totalPages}</span>
                  {results.page < results.totalPages && <a href={`/search?q=${searchConfig.q || ''}&page=${results.page + 1}`} className="px-4 py-2 bg-white border rounded hover:bg-gray-50">Next</a>}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

import { useLoader } from 'one'
import { db } from '~/lib/db'
export const loader = async ({ params }: { params: { slug: string } }) => {
  const set = await db.getSetWithCards(params.slug, 1, 24)
  if (!set) return { set: null, page: 1 }
  return { set, page: 1 }
}
export default function SetDetailPage() {
  const { set, page } = useLoader(loader)
  if (!set) return <div className="text-center py-12"><h1 className="text-2xl font-bold mb-4">Set Not Found</h1><a href="/games" className="text-blue-600 hover:underline">Back to Games</a></div>
  return (
    <div>
      <div className="mb-8">
        <a href={`/games/${set.game.slug}`} className="text-blue-600 hover:underline mb-4 inline-block">&larr; Back to {set.game.name}</a>
        <h1 className="text-3xl font-bold">{set.name}</h1>
        <p className="text-gray-600 mt-2">{set.game.name} | {set.totalCards} cards | Released {set.releaseDate}</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {set.cards.map((card: any) => (
          <a key={card.id} href={`/cards/${card.id}`} className="bg-white rounded-lg shadow p-3 hover:shadow-md transition">
            <div className="aspect-[3/4] bg-gray-100 rounded mb-2 flex items-center justify-center"><span className="text-gray-400 text-xs">{card.number}</span></div>
            <h3 className="font-semibold text-sm truncate">{card.name}</h3>
            <p className="text-xs text-gray-500 truncate">{card.rarity}</p>
          </a>
        ))}
      </div>
      {set.totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          {page > 1 && <a href={`/sets/${set.slug}?page=${page - 1}`} className="px-4 py-2 bg-white border rounded hover:bg-gray-50">Previous</a>}
          <span className="px-4 py-2">Page {page} of {set.totalPages}</span>
          {page < set.totalPages && <a href={`/sets/${set.slug}?page=${page + 1}`} className="px-4 py-2 bg-white border rounded hover:bg-gray-50">Next</a>}
        </div>
      )}
    </div>
  )
}

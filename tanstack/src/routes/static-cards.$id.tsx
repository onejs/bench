import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { db } from '~/lib/db'

export const Route = createFileRoute('/static-cards/$id')({
  loader: async ({ params }) => {
    const card = await db.getCardWithListings(params.id)
    if (!card) {
      throw notFound()
    }
    const [set, game, sellers] = await Promise.all([
      db.getSetBySlug(card.setId.replace(`${card.gameId}-`, '').replace(/-set-\d+$/, '')),
      db.getGameBySlug(card.gameId),
      db.getSellers(),
    ])
    return { card, set, game, sellers }
  },
  component: StaticCardPage,
  notFoundComponent: () => (
    <div className="text-center py-12">
      <h1 className="text-2xl font-bold mb-4">Card Not Found</h1>
      <Link to="/search" className="text-blue-600 hover:underline">
        Back to Search
      </Link>
    </div>
  ),
})

function StaticCardPage() {
  const { card, set, game, sellers } = Route.useLoaderData()
  const sellerMap = new Map(sellers.map((s) => [s.id, s]))

  return (
    <div>
      <div className="mb-6">
        <Link to="/search" className="text-blue-600 hover:underline">
          &larr; Back to Search
        </Link>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="aspect-[3/4] bg-gray-100 rounded flex items-center justify-center">
              <span className="text-gray-400">{card.number}</span>
            </div>
          </div>
        </div>
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h1 className="text-3xl font-bold mb-2">{card.name}</h1>
            <p className="text-gray-600 mb-4">
              {game?.name} | {set?.name || card.setId} | {card.number}
            </p>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <span className="text-sm text-gray-500">Rarity</span>
                <p className="font-semibold">{card.rarity}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Type</span>
                <p className="font-semibold">{card.type}</p>
              </div>
              {card.attributes.artist && (
                <div>
                  <span className="text-sm text-gray-500">Artist</span>
                  <p className="font-semibold">{card.attributes.artist as string}</p>
                </div>
              )}
              {card.attributes.hp && (
                <div>
                  <span className="text-sm text-gray-500">HP</span>
                  <p className="font-semibold">{card.attributes.hp as number}</p>
                </div>
              )}
            </div>
            {card.lowestPrice && (
              <div className="border-t pt-4">
                <span className="text-sm text-gray-500">Starting from</span>
                <p className="text-2xl font-bold text-green-600">
                  ${card.lowestPrice.toFixed(2)}
                </p>
                <p className="text-sm text-gray-500">
                  {card.listingCount} listings available
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

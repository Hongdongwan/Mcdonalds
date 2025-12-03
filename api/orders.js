import { MongoClient, ServerApiVersion, ObjectId } from 'mongodb'

const uri = process.env.MONGODB_URI

if (!uri) {
  throw new Error('MONGODB_URI is not set in environment variables')
}

let client
let clientPromise

if (!globalThis._mongoClientPromise) {
  client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  })
  globalThis._mongoClientPromise = client.connect()
}

clientPromise = globalThis._mongoClientPromise

function mapDocToOrder(doc) {
  const isDelivery = doc.type === 'DELIVERY'

  return {
    id: doc.id ?? String(doc._id),
    type: doc.type, // 'DELIVERY' | 'PICKUP'
    phone: doc.phone ?? '',
    items:
      Array.isArray(doc.items) && typeof doc.items[0] === 'string'
        ? doc.items.map((name) => ({ name, qty: 1 }))
        : doc.items ?? [],
    // DB에는 total_cost 필드를 사용하되, 이전 데이터 호환을 위해 total_price도 함께 체크
    totalPrice: doc.total_cost ?? doc.total_price ?? 0,
    status: doc.status, // COOKING, READY_FOR_PICKUP, ...
    createdAt: doc.created_at ?? doc.updated_at ?? new Date().toISOString(),
    eta: doc.eta ?? null,
    notes: doc.note ?? '',
    store: doc.store ?? '',
    updatedAt: doc.updated_at ?? null,
  }
}

export default async function handler(req, res) {
  const method = req.method

  if (!['GET', 'PATCH'].includes(method)) {
    res.setHeader('Allow', ['GET', 'PATCH'])
    return res.status(405).end(`Method ${method} Not Allowed`)
  }

  try {
    const client = await clientPromise
    const db = client.db(process.env.MONGODB_DB_NAME || 'mcdonalds')
    const collection = db.collection(process.env.MONGODB_COLLECTION || 'orders')

    if (method === 'GET') {
      const docs = await collection
        .find({})
        .sort({ updated_at: -1 })
        .limit(200)
        .toArray()

      const orders = docs.map((doc) => mapDocToOrder(doc))

      return res.status(200).json({ orders })
    }

    // PATCH: 상태 변경
    const { id, status } = req.body || {}

    if (!id || !status) {
      return res.status(400).json({ error: 'id와 status는 필수입니다.' })
    }

    const validStatuses = [
      'COOKING',
      'READY_FOR_PICKUP',
      'ON_DELIVERY',
      'DELIVERED',
      'PICKED_UP',
    ]

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: '유효하지 않은 상태입니다.' })
    }

    const filter = {
      $or: [
        { id },
        { _id: ObjectId.isValid(id) ? new ObjectId(id) : undefined },
      ].filter((f) => Object.keys(f).length > 0),
    }

    const now = new Date().toISOString()

    const result = await collection.findOneAndUpdate(
      filter,
      { $set: { status, updated_at: now } },
      { returnDocument: 'after' },
    )

    if (!result || !result.value) {
      return res.status(404).json({ error: '해당 주문을 찾을 수 없습니다.' })
    }

    const updatedOrder = mapDocToOrder(result.value)

    return res.status(200).json({ order: updatedOrder })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Failed to handle orders request' })
  }
}



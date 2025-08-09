import fs from 'fs';
const FILE = 'data/shops.json';
type Shop = { shop: string, accessToken: string };

function read(): Shop[] {
  try {
    const s = fs.readFileSync(FILE, 'utf-8');
    return JSON.parse(s || '[]');
  } catch (e) {
    return [];
  }
}

function write(data: Shop[]) {
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

export async function saveShop(shop: Shop) {
  const list = read().filter(s => s.shop !== shop.shop);
  list.push(shop);
  write(list);
}

export async function getShop(shop: string) {
  const list = read();
  return list.find(s => s.shop === shop) || null;
}

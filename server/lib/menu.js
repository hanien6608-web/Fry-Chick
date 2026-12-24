/* المنيو: الأسعار الحقيقية بتعيش في قاعدة البيانات، والسيرفر هو اللي
   بيحسب سعر أي طلب منها — مش المتصفح. */
import { query } from './db.js';
import { MENU_BASE } from './menu-base.js';
import { int, bool, str, ValidationError } from './validate.js';

export async function loadMenu() {
  const [items, extras] = await Promise.all([
    query('select id, section, name, description, price, sizes, image, badge, sort, available from menu_items order by sort, id'),
    query('select id, name, price, sort, available from menu_extras order by sort, id')
  ]);
  return { items, extras };
}

/* اللي الموقع محتاجه عشان يظبّط الأسعار والتوفر فوق data/menu.json */
export async function publicMenu() {
  const { items, extras } = await loadMenu();
  return {
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      price: i.price,
      sizes: i.sizes,
      available: i.available
    })),
    extras: extras.map((e) => ({ id: e.id, name: e.name, price: e.price, available: e.available }))
  };
}

export async function updateItem(id, patch) {
  const sets = [];
  const params = [id];
  let n = 1;

  if (patch.price !== undefined) {
    params.push(int(patch.price, { min: 0, max: 9999, field: 'price' }));
    sets.push('price = $' + (++n));
  }
  if (patch.available !== undefined) {
    params.push(bool(patch.available, 'available'));
    sets.push('available = $' + (++n));
  }
  if (patch.name !== undefined) {
    params.push(str(patch.name, { min: 1, max: 60, field: 'name' }));
    sets.push('name = $' + (++n));
  }
  if (patch.sizes !== undefined) {
    const sizes = {};
    ['L', 'XL', 'XXL'].forEach((k) => {
      if (patch.sizes && patch.sizes[k] !== undefined && patch.sizes[k] !== null) {
        sizes[k] = int(patch.sizes[k], { min: 0, max: 9999, field: 'sizes.' + k });
      }
    });
    if (!Object.keys(sizes).length) throw new ValidationError('مفيش أحجام صحيحة', 'sizes');
    params.push(JSON.stringify(sizes));
    sets.push('sizes = $' + (++n) + '::jsonb');
  }

  if (!sets.length) throw new ValidationError('مفيش حاجة تتعدل', 'patch');

  const rows = await query(
    'update menu_items set ' + sets.join(', ') + ', updated_at = now() where id = $1 returning *',
    params
  );
  if (!rows.length) throw new ValidationError('الصنف مش موجود', 'id');
  return rows[0];
}

/* رجّع أسعار data/menu.json زي ما كانت */
export async function resetMenu() {
  const rows = MENU_BASE.items.map((i) => ({
    id: i.id,
    price: i.price,
    sizes: i.sizes,
    name: i.name
  }));
  await query(
    `update menu_items m
        set price = b.price, sizes = b.sizes, name = b.name, available = true, updated_at = now()
       from jsonb_to_recordset($1::jsonb) as b(id text, price int, sizes jsonb, name text)
      where m.id = b.id`,
    [JSON.stringify(rows)]
  );
  return { ok: true, items: rows.length };
}

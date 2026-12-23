import { openDB } from 'idb';
import { makeDemo, type Data } from './domain';

const db = openDB('zachet-study', 1, {
  upgrade(database) {
    database.createObjectStore('app');
  }
});

export async function load(): Promise<Data> {
  const tx = (await db).transaction('app', 'readwrite');
  let data = await tx.store.get('state') as Data | undefined;

  if (!data) {
    data = makeDemo();
    await tx.store.put(data, 'state');
  }

  await tx.done;
  return data;
}

export async function update(change: (current: Data) => Data): Promise<Data> {
  const tx = (await db).transaction('app', 'readwrite');
  const current = await tx.store.get('state') as Data | undefined;
  const next = change(current ?? makeDemo());

  await tx.store.put(next, 'state');
  await tx.done;

  return next;
}

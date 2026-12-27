/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node test fixture. */
const { createServer } = require('node:http');
const assert = require('node:assert/strict');

// Simulate single-region Redis commands and atomic scripts used by Spotify.
function createRedisFixture() {
  const records = new Map();
  const get = key => {
    const record = records.get(key);
    if (!record || record.expiry <= Date.now()) { records.delete(key); return null; }
    return record.value;
  };
  const set = (key, value, ttl) => records.set(key, { value, expiry: Date.now() + Number(ttl) });
  function execute([command, ...args]) {
    if (command === 'GET') return get(args[0]);
    if (command === 'SET') {
      const [key, value, px, ttl, nx] = args;
      if (!px) {set(key,value,Infinity);return 'OK';}
      if(px==='NX'){if(get(key)!==null)return null;set(key,value,Number(nx));return 'OK';}
      assert(['PX','EX'].includes(px));
      if (nx === 'NX' && get(key) !== null) return null;
      set(key, value, px==='EX' ? Number(ttl)*1000 : ttl);
      return 'OK';
    }
    if (command === 'DEL') return args.reduce((count, key) => count + Number(records.delete(key)), 0);
    assert.equal(command, 'EVAL');
    const [script, count, ...rest] = args;
    const [key, lock] = rest.slice(0, count);
    const values = rest.slice(count);
    if (count === 1) {
      if (script === "return redis.call('GET',KEYS[1])") return get(key);
      assert(script.includes("redis.call('DEL',KEYS[1])"));
      return get(key) === values[0] ? Number(records.delete(key)) : 0;
    }
    if (script.includes("'NX','EX',86400")) {
      if(get(key)!==null)return 0;
      set(key,'1',86400000);set(lock,values[0],Infinity);return 1;
    }
    if (key.includes(':drive:')) {
      if(get(key)!==values[0])return 0;
      set(lock,values[1],Infinity);
      if(count===3)set(rest[2],values[2],Infinity);
      return 1;
    }
    if (script.includes("'NX','PX',60000")) {
      if (get(key) !== values[0] || get(lock) !== null) return 0;
      set(lock, values[1], 60000);
      return 1;
    }
    if (get(lock) !== values[0] || get(key) !== values[1]) return 0;
    if (script.includes("redis.call('SET',KEYS[1]")) {
      set(key, values[2], values[3]);
      records.delete(lock);
      return 1;
    }
    assert(script.includes("redis.call('DEL',KEYS[1],KEYS[2])"));
    records.delete(key);
    records.delete(lock);
    return 1;
  }
  return { records, execute };
}

module.exports = { createRedisFixture };

if (require.main === module) {
  const fixture = createRedisFixture();
  createServer(async (request, response) => {
    try {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const result = fixture.execute(JSON.parse(Buffer.concat(chunks).toString()));
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ result }));
    } catch {
      response.writeHead(400, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ error: 'Invalid fixture command' }));
    }
  }).listen(3199, '127.0.0.1', () => console.log('Redis fixture ready on 3199'));
}

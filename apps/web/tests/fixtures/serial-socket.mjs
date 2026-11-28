// PGlite has one backend session. The pinned socket adapter serializes individual
// protocol messages, but must also keep Parse/Bind/Execute/Sync from one client
// together when another client is issuing RPCs. Real PostgreSQL has one session
// per connection and does not need this fixture adapter.
export function serializeSocketExchanges(server) {
  const queue = server.queryQueue;
  const original = queue.enqueue.bind(queue);
  const clearOriginal = queue.clearQueueForHandler.bind(queue);
  const clearTransactionOriginal = queue.clearTransactionIfNeeded.bind(queue);
  const pending = [];
  const disconnected = new Set();
  let owner = null;
  let running = false;
  async function drain() {
    if (running) return;
    running = true;
    try {
      while (pending.length) {
        const index = owner === null ? 0 : pending.findIndex(item => item.id === owner);
        if (index < 0) break;
        const item = pending.splice(index, 1)[0];
        if(item.cleanup){
          try{await clearTransactionOriginal(item.id);item.resolve();}
          catch(error){item.reject(error);}
          finally{if(owner===item.id)owner=null;}
          continue;
        }
        owner = item.id;
        try {
          const result = await original(item.id, item.message, item.onData);
          const type = item.message[0];
          if ((type === 83 || type === 81 || type === 0 || type === 88) && !server.db.isInTransaction()) owner = null;
          item.resolve(result);
        } catch (error) { owner = null; item.reject(error); }
      }
    } finally { running = false; }
  }
  // Canceled Worker/Hyperdrive sockets may disappear without a protocol
  // Terminate/Sync. The adapter's original queue cannot see our pending items.
  // Serialize disconnect rollback after in-flight work, then release its owner;
  // otherwise every other client waits forever behind a disconnected handler.
  queue.clearQueueForHandler = id => {
    clearOriginal(id);disconnected.add(id);
    for(let index=pending.length-1;index>=0;index--){
      if(pending[index].id===id&&!pending[index].cleanup){pending.splice(index,1)[0].reject(new Error('Handler disconnected'));}
    }
  };
  queue.clearTransactionIfNeeded = id => new Promise((resolve,reject)=>{
    pending.push({id,cleanup:true,resolve,reject});void drain();
  });
  queue.enqueue = (id, message, onData) => new Promise((resolve, reject) => {
    if(disconnected.has(id)){reject(new Error('Handler disconnected'));return;}
    pending.push({ id, message, onData, resolve, reject });
    void drain();
  });
}
